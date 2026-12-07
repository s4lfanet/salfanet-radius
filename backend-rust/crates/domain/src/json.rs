//! Serializers that match `JSON.stringify` on Prisma results.

use chrono::NaiveDateTime;
use serde::Serializer;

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

/// JavaScript writes `7`, not `7.0`; Dart treats the two as different types.
pub(crate) fn number_option<S: Serializer>(value: &Option<f64>, s: S) -> Result<S::Ok, S::Error> {
    const MAX_SAFE_INTEGER: f64 = 9_007_199_254_740_991.0;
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
}
