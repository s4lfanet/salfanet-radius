//! Calendar days in the company's timezone, as UTC bounds for Prisma columns.
//! Mirrors `startOfDayWIBtoUTC` / `endOfDayWIBtoUTC` in `lib/timezone.ts`,
//! including their use of the zone's offset as of now.

use chrono::{DateTime, Duration, NaiveDate, NaiveDateTime, Offset, TimeZone, Utc};
use chrono_tz::Tz;
use sqlx::MySqlPool;

#[derive(Clone, Copy)]
pub struct CompanyClock {
    zone: Tz,
    offset: Duration,
}

impl CompanyClock {
    pub fn new(zone: Tz) -> Self {
        let seconds = zone
            .offset_from_utc_datetime(&Utc::now().naive_utc())
            .fix()
            .local_minus_utc();
        Self {
            zone,
            offset: Duration::seconds(seconds.into()),
        }
    }

    /// Company setting, else `fallback` (`NEXT_PUBLIC_TIMEZONE` or Jakarta).
    pub async fn load(pool: &MySqlPool, fallback: Tz) -> Result<Self, sqlx::Error> {
        let row: Option<(Option<String>,)> =
            sqlx::query_as("SELECT timezone FROM companies LIMIT 1")
                .fetch_optional(pool)
                .await?;
        let zone = row
            .and_then(|(name,)| name)
            .and_then(|name| name.parse().ok())
            .unwrap_or(fallback);
        Ok(Self::new(zone))
    }

    fn local_date(&self, instant: DateTime<Utc>) -> NaiveDate {
        instant.with_timezone(&self.zone).date_naive()
    }

    fn start_of(&self, day: NaiveDate) -> Option<NaiveDateTime> {
        day.and_hms_opt(0, 0, 0)?.checked_sub_signed(self.offset)
    }

    fn end_of(&self, day: NaiveDate) -> Option<NaiveDateTime> {
        day.and_hms_milli_opt(23, 59, 59, 999)?
            .checked_sub_signed(self.offset)
    }

    /// Start of the company-local day that `instant` falls on.
    pub fn start_of_today(&self, instant: DateTime<Utc>) -> Option<NaiveDateTime> {
        self.start_of(self.local_date(instant))
    }

    /// `YYYY-MM`. Out-of-range months roll over as `Date.UTC` does.
    pub fn month(&self, year: i32, month: u32) -> Option<(NaiveDateTime, NaiveDateTime)> {
        let index = i64::from(year) * 12 + i64::from(month) - 1;
        let first_of = |index: i64| {
            NaiveDate::from_ymd_opt(
                i32::try_from(index.div_euclid(12)).ok()?,
                u32::try_from(index.rem_euclid(12)).ok()? + 1,
                1,
            )
        };
        let first = first_of(index)?;
        let last = first_of(index + 1)?.pred_opt()?;
        // The legacy code builds both ends at 00:00 UTC and only then asks
        // which company-local day that is.
        let local = |day: NaiveDate| Some(self.local_date(day.and_hms_opt(0, 0, 0)?.and_utc()));
        Some((self.start_of(local(first)?)?, self.end_of(local(last)?)?))
    }

    /// Two `YYYY-MM-DD` company-local days, inclusive.
    pub fn days(&self, from: &str, to: &str) -> Option<(NaiveDateTime, NaiveDateTime)> {
        let day = |text: &str| NaiveDate::parse_from_str(text, "%Y-%m-%d").ok();
        Some((self.start_of(day(from)?)?, self.end_of(day(to)?)?))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(range: Option<(NaiveDateTime, NaiveDateTime)>) -> Option<(String, String)> {
        range.map(|(a, b)| (a.to_string(), b.to_string()))
    }

    #[test]
    fn jakarta_month_starts_the_evening_before_in_utc() {
        let clock = CompanyClock::new(chrono_tz::Asia::Jakarta);
        let expected = Some((
            "2026-01-31 17:00:00".to_owned(),
            "2026-02-28 16:59:59.999".to_owned(),
        ));
        assert_eq!(text(clock.month(2026, 2)), expected);
        assert_eq!(text(clock.days("2026-02-01", "2026-02-28")), expected);
        // Month 13 is January of the next year.
        assert_eq!(clock.month(2026, 13), clock.month(2027, 1));
        assert_eq!(clock.days("2026-02-30", "2026-03-01"), None);
    }
}
