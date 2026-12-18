//! `GET /api/dashboard/analytics`: the chart data behind the dashboard.

use chrono::{DateTime, Datelike, Duration, NaiveDateTime, Timelike, Utc};
use chrono_tz::Tz;
use serde_json::{Value, json};
use sqlx::MySqlPool;

use crate::calendar::{day_of_month, first_of_month, last_second_of_month};

const MONTHS: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

type Result<T> = std::result::Result<T, sqlx::Error>;

fn out_of_range() -> sqlx::Error {
    sqlx::Error::Protocol("date out of range".into())
}

/// The sections to build for `?type=`; anything unknown builds none.
fn wants(requested: &str, section: &str) -> bool {
    requested == "all" || requested == section
}

/// `Jan 26`, from the start of a month.
fn month_label(start: NaiveDateTime) -> String {
    format!(
        "{} {:02}",
        MONTHS[start.month0() as usize],
        start.year().rem_euclid(100)
    )
}

async fn sum_in(
    pool: &MySqlPool,
    kind: &'static str,
    from: NaiveDateTime,
    to: NaiveDateTime,
) -> Result<i64> {
    sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(amount), 0) AS SIGNED) FROM transactions
         WHERE type = ? AND date >= ? AND date <= ?",
    )
    .bind(kind)
    .bind(from)
    .bind(to)
    .fetch_one(pool)
    .await
}

async fn count_created(pool: &MySqlPool, from: NaiveDateTime, to: NaiveDateTime) -> Result<i64> {
    sqlx::query_scalar("SELECT COUNT(*) FROM pppoe_users WHERE createdAt >= ? AND createdAt <= ?")
        .bind(from)
        .bind(to)
        .fetch_one(pool)
        .await
}

async fn revenue(pool: &MySqlPool, year: i32, month: i64) -> Result<Value> {
    let mut monthly = Vec::new();
    for back in (0..12).rev() {
        let start = first_of_month(year, month - back).ok_or_else(out_of_range)?;
        let end = last_second_of_month(year, month - back).ok_or_else(out_of_range)?;
        monthly.push(json!({
            "month": month_label(start),
            "revenue": sum_in(pool, "INCOME", start, end).await?,
        }));
    }

    let this_month = first_of_month(year, month).ok_or_else(out_of_range)?;
    let by_category: Vec<(String, i64)> = sqlx::query_as(
        "SELECT COALESCE(NULLIF(c.name, ''), 'Lainnya'), CAST(COALESCE(SUM(t.amount), 0) AS SIGNED) AS total
         FROM transactions t LEFT JOIN transaction_categories c ON c.id = t.categoryId
         WHERE t.type = 'INCOME' AND t.date >= ?
         GROUP BY t.categoryId, c.name ORDER BY total DESC, t.categoryId LIMIT 6",
    )
    .bind(this_month)
    .fetch_all(pool)
    .await?;

    Ok(json!({
        "monthly": monthly,
        "byCategory": by_category
            .into_iter()
            .map(|(category, amount)| json!({ "category": category, "amount": amount }))
            .collect::<Vec<_>>(),
    }))
}

async fn users(pool: &MySqlPool, year: i32, month: i64) -> Result<Value> {
    let by_status: Vec<(String, i64)> =
        sqlx::query_as("SELECT status, COUNT(id) FROM pppoe_users GROUP BY status")
            .fetch_all(pool)
            .await?;
    let by_status: Vec<Value> = by_status
        .into_iter()
        .map(|(status, value)| {
            let name = match status.as_str() {
                "active" => "Active",
                "expired" => "Expired",
                "suspended" => "Suspended",
                "disabled" => "Disabled",
                other => other,
            };
            json!({ "name": name, "value": value })
        })
        .collect();

    let first = first_of_month(year, month - 11).ok_or_else(out_of_range)?;
    let mut total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM pppoe_users WHERE createdAt < ?")
        .bind(first)
        .fetch_one(pool)
        .await?;
    let mut growth = Vec::new();
    for back in (0..12).rev() {
        let start = first_of_month(year, month - back).ok_or_else(out_of_range)?;
        let end = last_second_of_month(year, month - back).ok_or_else(out_of_range)?;
        let new_users = count_created(pool, start, end).await?;
        total += new_users;
        growth.push(json!({
            "month": month_label(start),
            "newUsers": new_users,
            "totalUsers": total,
        }));
    }
    Ok(json!({ "byStatus": by_status, "growth": growth }))
}

async fn hotspot(pool: &MySqlPool, year: i32, month: i64) -> Result<Value> {
    let this_month = first_of_month(year, month).ok_or_else(out_of_range)?;
    let sales: Vec<(Option<String>, i64)> = sqlx::query_as(
        "SELECT p.name, COUNT(*) AS sold
         FROM hotspot_vouchers v LEFT JOIN hotspot_profiles p ON p.id = v.profileId
         WHERE v.status IN ('ACTIVE', 'EXPIRED') AND v.createdAt >= ?
         GROUP BY v.profileId, p.name ORDER BY sold DESC, v.profileId LIMIT 8",
    )
    .bind(this_month)
    .fetch_all(pool)
    .await?;
    let by_status: Vec<(String, i64)> =
        sqlx::query_as("SELECT status, COUNT(*) FROM hotspot_vouchers GROUP BY status")
            .fetch_all(pool)
            .await?;
    Ok(json!({
        "salesByProfile": sales
            .into_iter()
            .map(|(name, sold)| {
                let profile = name.filter(|n| !n.is_empty()).unwrap_or_else(|| "Unknown".into());
                json!({ "profile": profile, "sold": sold })
            })
            .collect::<Vec<_>>(),
        "byStatus": by_status
            .into_iter()
            .map(|(name, value)| json!({ "name": name, "value": value }))
            .collect::<Vec<_>>(),
    }))
}

/// Sessions per hour over the last day. Hours are labelled with the UTC hour,
/// as the legacy chart does.
async fn sessions(pool: &MySqlPool, now: DateTime<Utc>, year: i32, month: i64) -> Result<Value> {
    let mut hourly = Vec::new();
    for back in (0..24).rev() {
        let start = (now - Duration::hours(back + 1)).naive_utc();
        let end = (now - Duration::hours(back)).naive_utc();
        let (ppp, hotspot): (i64, i64) = sqlx::query_as(
            "SELECT CAST(COALESCE(SUM(groupname <> 'hotspot'), 0) AS SIGNED),
                    CAST(COALESCE(SUM(groupname = 'hotspot'), 0) AS SIGNED)
             FROM radacct
             WHERE acctstarttime <= ? AND (acctstoptime IS NULL OR acctstoptime >= ?)",
        )
        .bind(end)
        .bind(start)
        .fetch_one(pool)
        .await?;
        hourly.push(
            json!({ "time": format!("{:02}:00", end.hour()), "pppoe": ppp, "hotspot": hotspot }),
        );
    }

    let mut bandwidth = Vec::new();
    for back in (0..7).rev() {
        let day = i64::from(now.day()) - back;
        let start = day_of_month(year, month, day).ok_or_else(out_of_range)?;
        let end = start + Duration::seconds(24 * 3600 - 1);
        let (upload, download): (String, String) = sqlx::query_as(
            "SELECT CAST(COALESCE(SUM(acctinputoctets), 0) AS CHAR),
                    CAST(COALESCE(SUM(acctoutputoctets), 0) AS CHAR)
             FROM radacct WHERE acctstarttime >= ? AND acctstarttime <= ?",
        )
        .bind(start)
        .bind(end)
        .fetch_one(pool)
        .await?;
        let megabytes =
            |octets: &str| octets.parse::<f64>().unwrap_or_default() / (1024.0 * 1024.0);
        #[allow(clippy::cast_possible_truncation)] // rounded megabytes fit in i64
        bandwidth.push(json!({
            "time": format!("{}/{}", start.day(), start.month()),
            "upload": megabytes(&upload).round() as i64,
            "download": megabytes(&download).round() as i64,
        }));
    }
    Ok(json!({ "hourly": hourly, "bandwidth": bandwidth }))
}

/// The first 30 UTF-16 units, as `String.prototype.substring(0, 30)`.
fn first_30_units(text: &str) -> String {
    let units: Vec<u16> = text.encode_utf16().take(30).collect();
    String::from_utf16_lossy(&units)
}

async fn financial(pool: &MySqlPool, year: i32, month: i64) -> Result<Value> {
    let mut income_expense = Vec::new();
    for back in (0..6).rev() {
        let start = first_of_month(year, month - back).ok_or_else(out_of_range)?;
        let end = last_second_of_month(year, month - back).ok_or_else(out_of_range)?;
        income_expense.push(json!({
            "month": MONTHS[start.month0() as usize],
            "income": sum_in(pool, "INCOME", start, end).await?,
            "expense": sum_in(pool, "EXPENSE", start, end).await?,
        }));
    }

    let this_month = first_of_month(year, month).ok_or_else(out_of_range)?;
    let sources: Vec<(String, i64)> = sqlx::query_as(
        "SELECT description, CAST(COALESCE(SUM(amount), 0) AS SIGNED) AS total
         FROM transactions WHERE type = 'INCOME' AND date >= ?
         GROUP BY description ORDER BY total DESC, description LIMIT 5",
    )
    .bind(this_month)
    .fetch_all(pool)
    .await?;
    // The legacy fallback to categories only runs when this is empty, and it
    // reads the very same rows, so it can add nothing.
    let top_sources: Vec<Value> = sources
        .into_iter()
        .map(|(description, amount)| {
            let source = first_30_units(&description);
            json!({ "source": if source.is_empty() { "Lainnya".to_owned() } else { source }, "amount": amount })
        })
        .collect();
    Ok(json!({ "incomeExpense": income_expense, "topSources": top_sources }))
}

/// `data` of the response.
pub async fn analytics(pool: &MySqlPool, zone: Tz, requested: &str) -> Result<Value> {
    let now = Utc::now();
    let local = now.with_timezone(&zone);
    let (year, month) = (local.year(), i64::from(local.month()) - 1);

    // Insertion order is the order in the response.
    let mut data = serde_json::Map::new();
    if wants(requested, "revenue") {
        data.insert("revenue".to_owned(), revenue(pool, year, month).await?);
    }
    if wants(requested, "users") {
        data.insert("users".to_owned(), users(pool, year, month).await?);
    }
    if wants(requested, "hotspot") {
        data.insert("hotspot".to_owned(), hotspot(pool, year, month).await?);
    }
    if wants(requested, "sessions") {
        data.insert(
            "sessions".to_owned(),
            sessions(pool, now, year, month).await?,
        );
    }
    if wants(requested, "financial") {
        data.insert("financial".to_owned(), financial(pool, year, month).await?);
    }
    Ok(Value::Object(data))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn labels_and_truncation() {
        let start = first_of_month(2026, 0).map(month_label);
        assert_eq!(start.as_deref(), Some("Jan 26"));
        assert_eq!(first_30_units(&"a".repeat(40)).len(), 30);
        // One emoji is two UTF-16 units, so 15 of them fill the limit.
        assert_eq!(first_30_units(&"😀".repeat(20)).chars().count(), 15);
    }
}
