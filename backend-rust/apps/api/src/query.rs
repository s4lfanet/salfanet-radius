//! Query strings read the way the legacy handlers read them.

/// `URLSearchParams`: the first occurrence of a name wins.
pub struct Params(Vec<(String, String)>);

impl Params {
    pub fn parse(raw: Option<&str>) -> Self {
        Self(
            url::form_urlencoded::parse(raw.unwrap_or_default().as_bytes())
                .into_owned()
                .collect(),
        )
    }

    pub fn get(&self, name: &str) -> Option<&str> {
        self.0
            .iter()
            .find(|(n, _)| n == name)
            .map(|(_, v)| v.as_str())
    }
}

impl Params {
    /// The value, unless absent or empty (falsy in the legacy code).
    pub fn non_empty(&self, name: &str) -> Option<String> {
        self.get(name).filter(|v| !v.is_empty()).map(str::to_owned)
    }

    /// `parseInt` of a parameter; `None` if absent or not a number.
    pub fn number(&self, name: &str) -> Option<i64> {
        self.get(name).and_then(parse_int)
    }
}

/// JavaScript `parseInt`: leading integer, ignoring whatever follows.
fn parse_int(text: &str) -> Option<i64> {
    let text = text.trim_start();
    let sign = usize::from(text.starts_with(['-', '+']));
    let digits = text[sign..]
        .find(|c: char| !c.is_ascii_digit())
        .unwrap_or(text.len() - sign);
    text[..sign + digits].parse().ok()
}

/// `^\d{4}-\d{2}$`, without checking the month's range.
pub fn year_month(text: &str) -> Option<(i32, u32)> {
    let (year, month) = text.split_once('-')?;
    let digits = |s: &str, len| s.len() == len && s.bytes().all(|b| b.is_ascii_digit());
    if digits(year, 4) && digits(month, 2) {
        Some((year.parse().ok()?, month.parse().ok()?))
    } else {
        None
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct Paging {
    pub page: i64,
    pub limit: u64,
    pub offset: u64,
}

impl Paging {
    /// `None` where the legacy query would be rejected: a value that is not a
    /// number, a negative limit, or a page before the first.
    pub fn parse(params: &Params, default_limit: i64) -> Option<Self> {
        let read = |name: &str, default: i64| match params.get(name) {
            None | Some("") => Some(default),
            Some(text) => parse_int(text),
        };
        let page = read("page", 1)?;
        let limit = u64::try_from(read("limit", default_limit)?).ok()?;
        let offset = if limit == 0 {
            0
        } else {
            u64::try_from(page.checked_sub(1)?)
                .ok()?
                .checked_mul(limit)?
        };
        Some(Self {
            page,
            limit,
            offset,
        })
    }

    /// `Math.ceil(total / limit) || 1`; with a zero limit JavaScript yields
    /// `Infinity`, which JSON writes as `null`.
    pub fn total_pages(&self, total: i64) -> Option<u64> {
        let total = u64::try_from(total).unwrap_or_default();
        match (total, self.limit) {
            (0, _) => Some(1),
            (_, 0) => None,
            (total, limit) => Some(total.div_ceil(limit)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn paging(raw: &str) -> Option<Paging> {
        Paging::parse(&Params::parse(Some(raw)), 50)
    }

    #[test]
    fn reads_numbers_like_javascript() {
        assert_eq!(
            paging("page=3abc&limit=10&limit=99").map(|p| p.offset),
            Some(20)
        );
        assert_eq!(paging("page=&limit=").map(|p| p.limit), Some(50));
        assert_eq!(paging("page=abc"), None);
        assert_eq!(paging("page=0"), None);
        assert_eq!(paging("limit=-5"), None);
        assert_eq!(paging("limit=0").and_then(|p| p.total_pages(4)), None);
        assert_eq!(paging("limit=3").and_then(|p| p.total_pages(7)), Some(3));
    }
}
