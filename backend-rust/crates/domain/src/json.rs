//! Serializers that match `JSON.stringify` on Prisma results.

use chrono::NaiveDateTime;
use serde::Serializer;
use serde_json::Value;

/// A non-null Prisma `Decimal`.
pub(crate) fn decimal<S: Serializer>(value: &str, s: S) -> Result<S::Ok, S::Error> {
    decimal_option(&Some(value.to_owned()), s)
}

/// Prisma `Decimal` serializes as a string without trailing zeros.
pub(crate) fn decimal_option<S: Serializer>(
    value: &Option<String>,
    s: S,
) -> Result<S::Ok, S::Error> {
    match value.as_deref() {
        Some(text) if text.contains('.') => {
            s.serialize_str(text.trim_end_matches('0').trim_end_matches('.'))
        }
        Some(text) => s.serialize_str(text),
        None => s.serialize_none(),
    }
}

/// Rewrites the numbers in a stored JSON value the way a JavaScript parse and
/// stringify would: `1.0` becomes `1`, and integers go through a double.
pub(crate) fn javascript_numbers(value: Value) -> Value {
    /// Beyond this JavaScript switches notation and `i64` cannot hold it.
    const I64_LIMIT: f64 = 9.2e18;
    match value {
        Value::Number(n) => match n.as_f64() {
            Some(f) if f.fract() == 0.0 && f.abs() < I64_LIMIT => {
                #[allow(clippy::cast_possible_truncation)] // integral and in range
                Value::from(f as i64)
            }
            _ => Value::Number(n),
        },
        Value::Array(items) => items.into_iter().map(javascript_numbers).collect(),
        Value::Object(map) => Value::Object(
            map.into_iter()
                .map(|(k, v)| (k, javascript_numbers(v)))
                .collect(),
        ),
        other => other,
    }
}

const MAX_SAFE_INTEGER: f64 = 9_007_199_254_740_991.0;

/// Prisma `DateTime` columns hold UTC; JavaScript prints milliseconds and `Z`.
pub(crate) fn utc<S: Serializer>(value: &NaiveDateTime, s: S) -> Result<S::Ok, S::Error> {
    s.collect_str(&value.format("%Y-%m-%dT%H:%M:%S%.3fZ"))
}

pub(crate) fn utc_option<S: Serializer>(
    value: &Option<NaiveDateTime>,
    s: S,
) -> Result<S::Ok, S::Error> {
    match value {
        Some(v) => utc(v, s),
        None => s.serialize_none(),
    }
}

pub(crate) fn number<S: Serializer>(value: &f64, s: S) -> Result<S::Ok, S::Error> {
    number_option(&Some(*value), s)
}

/// An object the way JavaScript lists its keys: keys that are array indexes
/// (`"0"`, `"15"`, no leading zeros, below 2^32 - 1) first and in numeric
/// order, then the others in the order they were added. A repeated key keeps
/// its first position and takes the last value.
pub(crate) fn object_in_javascript_order(
    entries: impl IntoIterator<Item = (String, String)>,
) -> serde_json::Map<String, Value> {
    fn index(key: &str) -> Option<u32> {
        let digits = !key.is_empty() && key.bytes().all(|b| b.is_ascii_digit());
        let canonical = key == "0" || !key.starts_with('0');
        key.parse::<u32>()
            .ok()
            .filter(|n| digits && canonical && *n != u32::MAX)
    }
    let mut indexed = std::collections::BTreeMap::new();
    let mut named = serde_json::Map::new();
    for (key, value) in entries {
        match index(&key) {
            Some(n) => {
                indexed.insert(n, (key, value));
            }
            None => {
                named.insert(key, Value::String(value));
            }
        }
    }
    let mut map: serde_json::Map<String, Value> = indexed
        .into_values()
        .map(|(key, value)| (key, Value::String(value)))
        .collect();
    map.extend(named);
    map
}

/// A JSON column read as text.
pub(crate) fn column(text: Option<String>) -> Result<Option<Value>, sqlx::Error> {
    text.map(|t| serde_json::from_str(&t).map(javascript_numbers))
        .transpose()
        .map_err(|e| sqlx::Error::Decode(Box::new(e)))
}

/// JavaScript writes `7`, not `7.0`; Dart treats the two as different types.
pub(crate) fn number_option<S: Serializer>(value: &Option<f64>, s: S) -> Result<S::Ok, S::Error> {
    match *value {
        Some(v) if v.fract() == 0.0 && v.abs() <= MAX_SAFE_INTEGER => {
            #[allow(clippy::cast_possible_truncation)] // integral and in range
            s.serialize_i64(v as i64)
        }
        Some(v) => s.serialize_f64(v),
        None => s.serialize_none(),
    }
}

#[cfg(test)]
mod tests {
    use serde::Serialize;

    #[derive(Serialize)]
    struct Row {
        #[serde(serialize_with = "super::number_option")]
        n: Option<f64>,
        #[serde(serialize_with = "super::utc")]
        at: chrono::NaiveDateTime,
    }

    #[test]
    fn prints_like_javascript() -> Result<(), serde_json::Error> {
        let at = chrono::DateTime::UNIX_EPOCH.naive_utc();
        let text = |n| serde_json::to_string(&Row { n, at });
        assert_eq!(
            text(Some(7.0))?,
            r#"{"n":7,"at":"1970-01-01T00:00:00.000Z"}"#
        );
        assert!(text(Some(-6.25))?.starts_with(r#"{"n":-6.25,"#));
        assert!(text(None)?.starts_with(r#"{"n":null,"#));
        Ok(())
    }

    #[test]
    fn lists_keys_like_javascript() {
        let pairs = ["b", "10", "a", "2", "007", "b", "-1", "4294967295"]
            .map(|k| (k.to_owned(), k.to_owned() + "!"));
        let keys: Vec<String> = super::object_in_javascript_order(pairs)
            .keys()
            .cloned()
            .collect();
        // Indexes by value, then the rest in order; "b" keeps its first place.
        assert_eq!(keys, ["2", "10", "b", "a", "007", "-1", "4294967295"]);
    }
}
