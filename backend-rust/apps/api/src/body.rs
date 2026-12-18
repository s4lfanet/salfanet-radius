//! Reading a request body the way the legacy handlers do: `await request.json()`
//! followed by a destructure and JavaScript truthiness checks.

use serde_json::{Map, Value};

/// A parsed JSON body.
pub struct Body(Map<String, Value>);

impl Body {
    /// `None` where the legacy `request.json()` or destructuring would throw
    /// (invalid JSON, or `null`), which ends in a 500.
    ///
    /// A body that is a number, string or array destructures to no fields.
    pub fn parse(bytes: &[u8]) -> Option<Self> {
        match serde_json::from_slice(bytes).ok()? {
            Value::Null => None,
            Value::Object(map) => Some(Self(map)),
            _ => Some(Self(Map::new())),
        }
    }

    pub fn get(&self, name: &str) -> Option<&Value> {
        self.0.get(name)
    }

    /// JavaScript truthiness of a field.
    pub fn has(&self, name: &str) -> bool {
        self.get(name).is_some_and(truthy)
    }
}

pub fn truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64().is_some_and(|f| f != 0.0 && !f.is_nan()),
        Value::String(s) => !s.is_empty(),
        Value::Array(_) | Value::Object(_) => true,
    }
}

/// A truthy field of a type Prisma rejects, which ends in a 500.
#[derive(Debug, PartialEq, Eq)]
pub struct WrongType;

/// A truthy field that must be a string.
pub fn text(body: &Body, name: &str) -> Result<Option<String>, WrongType> {
    match body.get(name) {
        Some(v) if truthy(v) => v.as_str().map(|s| Some(s.to_owned())).ok_or(WrongType),
        _ => Ok(None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn follows_javascript_truthiness() {
        let body = Body::parse(br#"{"a":"","b":0,"c":null,"d":false,"e":"x","f":[],"g":5}"#)
            .unwrap_or_else(|| Body(Map::new()));
        let truthy: Vec<_> = ["a", "b", "c", "d", "e", "f", "g", "missing"]
            .into_iter()
            .map(|n| body.has(n))
            .collect();
        assert_eq!(
            truthy,
            [false, false, false, false, true, true, true, false]
        );
        assert!(Body::parse(b"null").is_none());
        assert!(Body::parse(b"{").is_none());
        assert!(Body::parse(b"[1]").is_some_and(|b| !b.has("name")));
        assert_eq!(text(&body, "g"), Err(WrongType));
        assert_eq!(text(&body, "e"), Ok(Some("x".to_owned())));
        assert_eq!(text(&body, "a"), Ok(None));
    }
}
