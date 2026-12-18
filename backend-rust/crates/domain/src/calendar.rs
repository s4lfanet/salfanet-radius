//! `Date.UTC` arithmetic, which the legacy dashboards use for month windows.

use chrono::{Duration, NaiveDate, NaiveDateTime};

/// `Date.UTC(year, month0, 1)`, where `month0` may be out of range.
pub(crate) fn first_of_month(year: i32, month0: i64) -> Option<NaiveDateTime> {
    let index = i64::from(year) * 12 + month0;
    NaiveDate::from_ymd_opt(
        i32::try_from(index.div_euclid(12)).ok()?,
        u32::try_from(index.rem_euclid(12)).ok()? + 1,
        1,
    )?
    .and_hms_opt(0, 0, 0)
}

/// `Date.UTC(year, month0 + 1, 0, 23, 59, 59)`: the last second of the month.
/// A row at 23:59:59.500 falls outside it, as in the legacy code.
pub(crate) fn last_second_of_month(year: i32, month0: i64) -> Option<NaiveDateTime> {
    Some(first_of_month(year, month0 + 1)? - Duration::seconds(1))
}

/// `Date.UTC(year, month0, day)` for any `day`, including zero and negatives.
pub(crate) fn day_of_month(year: i32, month0: i64, day: i64) -> Option<NaiveDateTime> {
    Some(first_of_month(year, month0)? + Duration::days(day - 1))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rolls_over_like_date_utc() {
        let text = |d: Option<NaiveDateTime>| d.map(|d| d.to_string());
        assert_eq!(
            text(first_of_month(2026, 12)).as_deref(),
            Some("2027-01-01 00:00:00")
        );
        assert_eq!(
            text(first_of_month(2026, -1)).as_deref(),
            Some("2025-12-01 00:00:00")
        );
        assert_eq!(
            text(last_second_of_month(2026, 1)).as_deref(),
            Some("2026-02-28 23:59:59")
        );
        assert_eq!(
            text(day_of_month(2026, 2, 0)).as_deref(),
            Some("2026-02-28 00:00:00")
        );
        assert_eq!(
            text(day_of_month(2026, 2, -2)).as_deref(),
            Some("2026-02-26 00:00:00")
        );
    }
}
