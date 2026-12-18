//! Timestamps for rows the application writes itself.
//!
//! Prisma fills `@default(now())` and `@updatedAt` with the current UTC time,
//! while the database default (`CURRENT_TIMESTAMP`) follows the server's local
//! zone. Rows written from here must therefore carry an explicit UTC value, to
//! sit beside the ones Prisma writes.

use chrono::{NaiveDateTime, SubsecRound, Utc};

/// Now in UTC, cut to the millisecond precision of `DATETIME(3)` columns.
pub fn now_utc_ms() -> NaiveDateTime {
    Utc::now().naive_utc().trunc_subsecs(3)
}

#[cfg(test)]
mod tests {
    use chrono::Timelike;

    use super::*;

    #[test]
    fn keeps_whole_milliseconds_only() {
        assert_eq!(now_utc_ms().nanosecond() % 1_000_000, 0);
    }
}
