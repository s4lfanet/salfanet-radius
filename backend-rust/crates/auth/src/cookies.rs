use percent_encoding::percent_decode_str;

fn pairs(header: &str) -> impl Iterator<Item = (&str, &str)> {
    header.split(';').filter_map(|part| {
        let (name, value) = part.split_once('=')?;
        Some((name.trim(), value.trim()))
    })
}

fn decode(value: &str) -> String {
    percent_decode_str(value).decode_utf8_lossy().into_owned()
}

pub(crate) fn get(header: &str, name: &str) -> Option<String> {
    pairs(header)
        .find(|(n, _)| *n == name)
        .map(|(_, v)| decode(v))
}

/// NextAuth splits a cookie larger than 4 KB into `name.0`, `name.1`, …
pub(crate) fn get_chunked(header: &str, name: &str) -> Option<String> {
    if let Some(whole) = get(header, name) {
        return Some(whole);
    }
    let mut chunks: Vec<(u32, String)> = pairs(header)
        .filter_map(|(n, v)| {
            let index = n.strip_prefix(name)?.strip_prefix('.')?.parse().ok()?;
            Some((index, decode(v)))
        })
        .collect();
    if chunks.is_empty() {
        return None;
    }
    chunks.sort_by_key(|(index, _)| *index);
    Some(chunks.into_iter().map(|(_, value)| value).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_the_exact_name() {
        let header = "x-token=no; token=a%3Db; other=1";
        assert_eq!(get(header, "token").as_deref(), Some("a=b"));
        assert_eq!(get(header, "missing"), None);
    }

    #[test]
    fn joins_chunks_in_numeric_order() {
        let header = "s.10=c; s.2=b; s.0=a";
        assert_eq!(get_chunked(header, "s").as_deref(), Some("abc"));
    }
}
