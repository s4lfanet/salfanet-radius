//! The admin dashboard (`GET /api/dashboard/stats`).
//!
//! Each block fails on its own, as in the legacy handler: a query that errors
//! leaves its numbers at zero and the rest of the page still renders.

use std::{
    collections::{HashMap, HashSet},
    future::Future,
    time::Duration,
};

use chrono::{DateTime, Datelike, NaiveDateTime, Utc};
use chrono_tz::Tz;
use salfanet_integrations::{
    mikrotik::{self, Kind, LiveSession},
    systemd::{UnitState, unit_state},
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::{MySqlPool, QueryBuilder};

use crate::{calendar::first_of_month, json, online, period::CompanyClock};

/// Live router data is a supplement to `radacct`; a dead router must not hold
/// the page back.
const MIKROTIK_BUDGET: Duration = Duration::from_secs(12);
const CHUNK: usize = 1000;
const DAY_MS: f64 = 86_400_000.0;
const MONTH_NAMES: [&str; 12] = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
];

/// Logs a failed block and falls back to its zero value.
async fn or_zero<T: Default>(block: &str, work: impl Future<Output = Result<T, sqlx::Error>>) -> T {
    work.await.unwrap_or_else(|error| {
        tracing::error!(%error, block, "dashboard block failed");
        T::default()
    })
}

/// `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' })`.
fn rupiah(amount: i64) -> String {
    let digits = amount.unsigned_abs().to_string();
    let mut grouped = String::new();
    for (n, c) in digits.chars().enumerate() {
        if n > 0 && (digits.len() - n).is_multiple_of(3) {
            grouped.push('.');
        }
        grouped.push(c);
    }
    format!("{}Rp\u{a0}{grouped}", if amount < 0 { "-" } else { "" })
}

/// `IN (...)` over many values, a thousand per statement.
async fn strings_in(
    pool: &MySqlPool,
    select: &str,
    values: &[String],
) -> Result<Vec<String>, sqlx::Error> {
    let mut found = Vec::new();
    for chunk in values.chunks(CHUNK) {
        let mut query = QueryBuilder::new(select);
        query.push(" IN (");
        let mut list = query.separated(", ");
        for value in chunk {
            list.push_bind(value.clone());
        }
        list.push_unseparated(")");
        found.extend(query.build_query_scalar::<String>().fetch_all(pool).await?);
    }
    Ok(found)
}

fn normalised(username: &str) -> &str {
    username.split('@').next().unwrap_or(username)
}

/// Routers that may be asked, with how they authenticate.
struct Routers {
    local: HashSet<String>,
    live: Vec<LiveSession>,
}

async fn routers(pool: &MySqlPool) -> Result<Routers, sqlx::Error> {
    let all: Vec<(String, String)> =
        sqlx::query_as("SELECT id, authMode FROM nas WHERE isActive = 1")
            .fetch_all(pool)
            .await?;
    let live = if all.is_empty() {
        Vec::new()
    } else {
        let ids: Vec<String> = all.iter().map(|(id, _)| id.clone()).collect();
        let endpoints = online::endpoints(pool, ids).await?;
        tokio::time::timeout(MIKROTIK_BUDGET, mikrotik::live_sessions(endpoints))
            .await
            .unwrap_or_else(|_| {
                tracing::warn!("MikroTik session fetch exceeded its budget; radacct counts only");
                Vec::new()
            })
    };
    Ok(Routers {
        local: all
            .iter()
            .filter(|(_, mode)| mode != "radius")
            .map(|(id, _)| id.clone())
            .collect(),
        live,
    })
}

/// Online PPPoE and hotspot sessions: accounting first, then what the routers
/// report on top.
async fn sessions(pool: &MySqlPool, now: NaiveDateTime) -> Result<(i64, i64), sqlx::Error> {
    let open: Vec<String> = sqlx::query_scalar(
        "SELECT username FROM radacct WHERE acctstoptime IS NULL AND username <> ''",
    )
    .fetch_all(pool)
    .await?;
    let online: HashSet<String> = open.into_iter().collect();
    let (mut pppoe, mut hotspot) = (0_i64, 0_i64);

    if !online.is_empty() {
        let all: Vec<String> = online.iter().cloned().collect();
        let mut wanted: Vec<String> = all
            .iter()
            .flat_map(|u| [u.clone(), normalised(u).to_owned()])
            .collect();
        wanted.sort_unstable();
        wanted.dedup();
        let (users, vouchers) = tokio::try_join!(
            strings_in(
                pool,
                "SELECT username FROM pppoe_users WHERE username",
                &wanted
            ),
            strings_in(pool, "SELECT code FROM hotspot_vouchers WHERE code", &all),
        )?;
        let users: HashSet<String> = users.iter().map(|u| u.to_lowercase()).collect();
        let vouchers: HashSet<String> = vouchers.into_iter().collect();
        for username in &all {
            if users.contains(&username.to_lowercase())
                || users.contains(&normalised(username).to_lowercase())
            {
                pppoe += 1;
            } else if vouchers.contains(username) {
                hotspot += 1;
            }
        }
    }

    let routers = routers(pool).await?;
    let on_router: HashSet<&str> = routers.live.iter().map(|s| s.username.as_str()).collect();

    // ACTIVE vouchers with a login newer than their last accounting stop have
    // no Accounting-Start yet; count them only while a router shows them.
    let mut query = QueryBuilder::new(
        "SELECT code, firstLoginAt FROM hotspot_vouchers
         WHERE status = 'ACTIVE' AND firstLoginAt IS NOT NULL
           AND (expiresAt IS NULL OR expiresAt > ",
    );
    query.push_bind(now).push(")");
    let online_list: Vec<&String> = online.iter().collect();
    for chunk in online_list.chunks(CHUNK) {
        query.push(" AND code NOT IN (");
        let mut list = query.separated(", ");
        for username in chunk {
            list.push_bind((*username).clone());
        }
        list.push_unseparated(")");
    }
    let candidates: Vec<(String, NaiveDateTime)> = query.build_query_as().fetch_all(pool).await?;

    let mut synthetic = HashSet::new();
    if !candidates.is_empty() {
        let codes: Vec<String> = candidates.iter().map(|(c, _)| c.clone()).collect();
        let mut stops: Vec<(String, NaiveDateTime)> = Vec::new();
        for chunk in codes.chunks(CHUNK) {
            let mut query = QueryBuilder::new(
                "SELECT username, acctstoptime FROM radacct
                 WHERE acctstoptime IS NOT NULL AND username IN (",
            );
            let mut list = query.separated(", ");
            for code in chunk {
                list.push_bind(code.clone());
            }
            list.push_unseparated(")");
            stops.extend(
                query
                    .build_query_as::<(String, NaiveDateTime)>()
                    .fetch_all(pool)
                    .await?,
            );
        }
        stops.sort_by_key(|(_, stopped)| std::cmp::Reverse(*stopped));
        let mut latest: HashMap<&str, NaiveDateTime> = HashMap::new();
        for (username, stopped) in &stops {
            latest.entry(username.as_str()).or_insert(*stopped);
        }
        for (code, first_login) in &candidates {
            let after_last_stop = latest
                .get(code.as_str())
                .is_none_or(|stop| stop < first_login);
            if after_last_stop && on_router.contains(code.as_str()) {
                synthetic.insert(code.as_str());
            }
        }
        hotspot += i64::try_from(synthetic.len()).unwrap_or_default();
    }

    if !routers.live.is_empty() {
        let names: Vec<String> = on_router.iter().map(|n| (*n).to_owned()).collect();
        let (users, vouchers) = tokio::try_join!(
            strings_in(
                pool,
                "SELECT username FROM pppoe_users WHERE username",
                &names
            ),
            strings_in(pool, "SELECT code FROM hotspot_vouchers WHERE code", &names),
        )?;
        let users: HashSet<String> = users.into_iter().collect();
        let vouchers: HashSet<String> = vouchers.into_iter().collect();
        // Every raw session counts, duplicates included, to match the
        // sessions page.
        for session in &routers.live {
            let name = session.username.as_str();
            if online.contains(name) || synthetic.contains(name) {
                continue;
            }
            if users.contains(name) {
                pppoe += 1;
            } else if vouchers.contains(name) {
                hotspot += 1;
            } else if routers.local.contains(&session.router) {
                match session.kind {
                    Kind::Hotspot => hotspot += 1,
                    Kind::Ppp => pppoe += 1,
                }
            }
            // Unregistered users on RADIUS routers are not counted.
        }
    }
    Ok((pppoe, hotspot))
}

async fn count(pool: &MySqlPool, sql: &'static str) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar(sql).fetch_one(pool).await
}

/// `SUM(...)` that is zero when there is nothing to add up.
async fn total(
    pool: &MySqlPool,
    sql: &'static str,
    binds: impl IntoIterator<Item = NaiveDateTime>,
) -> Result<i64, sqlx::Error> {
    let mut query = sqlx::query_scalar(sql);
    for bind in binds {
        query = query.bind(bind);
    }
    query.fetch_one(pool).await
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
struct Upcoming {
    invoice_number: String,
    customer_name: String,
    customer_username: String,
    amount: i32,
    #[serde(serialize_with = "json::utc")]
    due_date: NaiveDateTime,
    status: String,
    #[sqlx(skip)]
    days_until_due: i64,
}

async fn upcoming(pool: &MySqlPool, now: DateTime<Utc>) -> Result<Vec<Upcoming>, sqlx::Error> {
    let window = (now + chrono::Duration::days(7)).naive_utc();
    let mut rows: Vec<Upcoming> = sqlx::query_as(
        "SELECT invoiceNumber AS invoice_number,
                COALESCE(NULLIF(customerName, ''), '-') AS customer_name,
                COALESCE(NULLIF(customerUsername, ''), '-') AS customer_username,
                amount, dueDate AS due_date, status
         FROM invoices
         WHERE status IN ('PENDING', 'OVERDUE') AND dueDate <= ?
         ORDER BY dueDate ASC LIMIT 20",
    )
    .bind(window)
    .fetch_all(pool)
    .await?;
    for row in &mut rows {
        let ms = row.due_date.and_utc().timestamp_millis() - now.timestamp_millis();
        #[allow(clippy::cast_possible_truncation)] // a few days of milliseconds
        {
            row.days_until_due = (ms as f64 / DAY_MS).ceil() as i64;
        }
    }
    Ok(rows)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AgentSales {
    agent_id: String,
    agent_name: String,
    sold: i64,
    revenue: i64,
}

async fn agent_sales(
    pool: &MySqlPool,
    from: NaiveDateTime,
    to: NaiveDateTime,
) -> Result<Vec<AgentSales>, sqlx::Error> {
    let rows: Vec<(String, Option<String>, i64, i64)> = sqlx::query_as(
        "SELECT v.agentId, a.name, COUNT(*),
                CAST(COALESCE(SUM(p.sellingPrice), 0) AS SIGNED)
         FROM hotspot_vouchers v
         LEFT JOIN agents a ON a.id = v.agentId
         LEFT JOIN hotspot_profiles p ON p.id = v.profileId
         WHERE v.agentId IS NOT NULL AND v.firstLoginAt >= ? AND v.firstLoginAt < ?
         GROUP BY v.agentId, a.name
         ORDER BY COUNT(*) DESC, v.agentId",
    )
    .bind(from)
    .bind(to)
    .fetch_all(pool)
    .await?;
    Ok(rows
        .into_iter()
        .map(|(agent_id, name, sold, revenue)| AgentSales {
            agent_name: name.unwrap_or_else(|| agent_id.clone()),
            agent_id,
            sold,
            revenue,
        })
        .collect())
}

#[derive(Serialize, sqlx::FromRow)]
struct AuthEntry {
    username: String,
    reply: String,
    #[serde(serialize_with = "json::utc")]
    authdate: NaiveDateTime,
}

#[derive(Serialize, sqlx::FromRow)]
struct Activity {
    id: String,
    user: String,
    action: String,
    #[serde(serialize_with = "json::utc")]
    time: NaiveDateTime,
    status: String,
    module: String,
}

/// Is FreeRADIUS running? The service manager answers where it can; otherwise
/// accounting activity in the last hour stands in.
async fn radius_running(pool: &MySqlPool, now: NaiveDateTime) -> bool {
    match unit_state("freeradius").await {
        UnitState::Active => true,
        UnitState::NotActive => false,
        UnitState::Unknown => {
            let since = now - chrono::Duration::hours(1);
            sqlx::query_scalar::<_, i64>(
                "SELECT EXISTS(SELECT 1 FROM radacct
                 WHERE acctstoptime IS NULL OR acctupdatetime >= ? OR acctstarttime >= ?)",
            )
            .bind(since)
            .bind(since)
            .fetch_one(pool)
            .await
            .map(|found| found == 1)
            .unwrap_or(false)
        }
    }
}

/// The body of the response, without `success`.
pub async fn stats(
    pool: &MySqlPool,
    zone: Tz,
    requested: Option<(i32, i64)>,
) -> Result<Value, sqlx::Error> {
    let clock = CompanyClock::load(pool, zone).await?;
    let now = Utc::now();
    let now_naive = now.naive_utc();

    let current = {
        let local = now.with_timezone(&zone);
        format!("{}-{:02}", local.year(), local.month())
    };
    let (year, month0) = requested.unwrap_or_else(|| {
        let local = now.with_timezone(&zone);
        (local.year(), i64::from(local.month()) - 1)
    });
    let month_key = format!("{year}-{:02}", month0 + 1);
    let period_label = usize::try_from(month0)
        .ok()
        .and_then(|m| MONTH_NAMES.get(m))
        .map_or_else(
            || format!("undefined {year}"),
            |name| format!("{name} {year}"),
        );
    let (Some(month_start), Some(next_start)) = (
        first_of_month(year, month0),
        first_of_month(year, month0 + 1),
    ) else {
        return Err(sqlx::Error::Protocol("month out of range".into()));
    };
    let today_start = clock
        .start_of_today(now)
        .ok_or_else(|| sqlx::Error::Protocol("start of day out of range".into()))?;

    let (pppoe_sessions, hotspot_sessions) = or_zero("sessions", sessions(pool, now_naive)).await;

    let (total_users, active_users, isolated, suspended, registrations, unused_vouchers) = tokio::join!(
        or_zero("users", count(pool, "SELECT COUNT(*) FROM pppoe_users")),
        or_zero(
            "active users",
            count(
                pool,
                "SELECT COUNT(*) FROM pppoe_users WHERE status IN ('active', 'ACTIVE')"
            )
        ),
        or_zero(
            "isolated users",
            count(
                pool,
                "SELECT COUNT(*) FROM pppoe_users
                 WHERE status IN ('isolated', 'ISOLATED', 'blocked', 'BLOCKED')"
            )
        ),
        or_zero(
            "suspended users",
            count(
                pool,
                "SELECT COUNT(*) FROM pppoe_users WHERE status IN ('suspended', 'SUSPENDED')"
            )
        ),
        or_zero(
            "registrations",
            count(
                pool,
                "SELECT COUNT(*) FROM registration_requests WHERE status IN ('PENDING', 'REVIEWING')"
            )
        ),
        or_zero(
            "unused vouchers",
            count(
                pool,
                "SELECT COUNT(*) FROM hotspot_vouchers WHERE status = 'WAITING' AND firstLoginAt IS NULL"
            )
        ),
    );

    let voucher_sum = "SELECT CAST(COALESCE(SUM(p.sellingPrice), 0) AS SIGNED)
         FROM hotspot_vouchers v LEFT JOIN hotspot_profiles p ON p.id = v.profileId
         WHERE v.status IN ('ACTIVE', 'EXPIRED') AND v.firstLoginAt >= ?";
    let voucher_month = "SELECT CAST(COALESCE(SUM(p.sellingPrice), 0) AS SIGNED)
         FROM hotspot_vouchers v LEFT JOIN hotspot_profiles p ON p.id = v.profileId
         WHERE v.status IN ('ACTIVE', 'EXPIRED') AND v.firstLoginAt >= ? AND v.firstLoginAt < ?";
    let (voucher_today, voucher_revenue, upcoming, agents) = tokio::join!(
        or_zero(
            "voucher revenue today",
            total(pool, voucher_sum, [today_start])
        ),
        or_zero(
            "voucher revenue",
            total(pool, voucher_month, [month_start, next_start])
        ),
        or_zero("upcoming invoices", upcoming(pool, now)),
        or_zero("agent sales", agent_sales(pool, month_start, next_start)),
    );

    let (invoice_today, invoice_count_today, invoice_month, invoice_count_month, unpaid, all_time) = tokio::join!(
        or_zero(
            "invoice revenue today",
            total(
                pool,
                "SELECT CAST(COALESCE(SUM(amount), 0) AS SIGNED) FROM invoices
                 WHERE status = 'PAID' AND paidAt >= ?",
                [today_start]
            )
        ),
        or_zero(
            "invoice count today",
            total(
                pool,
                "SELECT COUNT(*) FROM invoices WHERE status = 'PAID' AND paidAt >= ?",
                [today_start]
            )
        ),
        or_zero(
            "invoice revenue",
            total(
                pool,
                "SELECT CAST(COALESCE(SUM(amount), 0) AS SIGNED) FROM invoices
                 WHERE status = 'PAID' AND paidAt >= ? AND paidAt < ?",
                [month_start, next_start]
            )
        ),
        or_zero(
            "invoice count",
            total(
                pool,
                "SELECT COUNT(*) FROM invoices WHERE status = 'PAID' AND paidAt >= ? AND paidAt < ?",
                [month_start, next_start]
            )
        ),
        or_zero(
            "unpaid invoices",
            count(
                pool,
                "SELECT COUNT(*) FROM invoices WHERE status IN ('PENDING', 'OVERDUE')"
            )
        ),
        or_zero(
            "all-time revenue",
            count(
                pool,
                "SELECT CAST(COALESCE(SUM(amount), 0) AS SIGNED) FROM invoices WHERE status = 'PAID'"
            )
        ),
    );

    let (auth_log, accepted, rejected, activities) = tokio::join!(
        or_zero("RADIUS log", async {
            sqlx::query_as::<_, AuthEntry>(
                "SELECT username, reply, authdate FROM radpostauth
                     ORDER BY authdate DESC LIMIT 15",
            )
            .fetch_all(pool)
            .await
        }),
        or_zero(
            "RADIUS accepts",
            total(
                pool,
                "SELECT COUNT(*) FROM radpostauth WHERE reply = 'Access-Accept' AND authdate >= ?",
                [today_start]
            )
        ),
        or_zero(
            "RADIUS rejects",
            total(
                pool,
                "SELECT COUNT(*) FROM radpostauth WHERE reply = 'Access-Reject' AND authdate >= ?",
                [today_start]
            )
        ),
        or_zero("activities", async {
            sqlx::query_as::<_, Activity>(
                "SELECT id, username AS user, description AS action, createdAt AS time,
                            status, module
                     FROM activity_logs ORDER BY createdAt DESC LIMIT 10",
            )
            .fetch_all(pool)
            .await
        }),
    );

    let agent_total_sold: i64 = agents.iter().map(|a| a.sold).sum();
    let agent_total_revenue: i64 = agents.iter().map(|a| a.revenue).sum();
    let top_agents: Vec<&AgentSales> = agents.iter().take(5).collect();
    let radius = radius_running(pool, now_naive).await;

    Ok(json!({
        "stats": {
            "totalPppoeUsers": total_users,
            "activePppoeUsers": active_users,
            "activeSessionsPPPoE": pppoe_sessions,
            "activeSessionsHotspot": hotspot_sessions,
            "unusedVouchers": unused_vouchers,
            "isolatedCount": isolated,
            "suspendedCount": suspended,
            "newRegistrations": registrations,
            "upcomingInvoices": upcoming,
            "voucherRevenue": voucher_revenue,
            "voucherRevenueFormatted": rupiah(voucher_revenue),
            "voucherRevenueToday": voucher_today,
            "voucherRevenueTodayFormatted": rupiah(voucher_today),
            "invoiceRevenue": invoice_month,
            "invoiceRevenueFormatted": rupiah(invoice_month),
            "invoiceRevenueToday": invoice_today,
            "invoiceRevenueTodayFormatted": rupiah(invoice_today),
            "invoiceCountToday": invoice_count_today,
            "invoiceCountMonth": invoice_count_month,
            "unpaidInvoicesCount": unpaid,
            "totalAllTimeRevenue": all_time,
            "totalAllTimeRevenueFormatted": rupiah(all_time),
        },
        "activities": activities,
        "systemStatus": { "radius": radius, "database": true, "api": true },
        "agentSales": top_agents,
        "agentSalesTotal": { "count": agent_total_sold, "revenue": agent_total_revenue },
        "radiusAuthLog": auth_log,
        "radiusAuthStats": { "acceptToday": accepted, "rejectToday": rejected },
        "periodLabel": period_label,
        "monthKey": month_key,
        "isCurrentMonth": month_key == current,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_rupiah_like_intl() {
        assert_eq!(rupiah(0), "Rp\u{a0}0");
        assert_eq!(rupiah(999), "Rp\u{a0}999");
        assert_eq!(rupiah(1_290_000), "Rp\u{a0}1.290.000");
        assert_eq!(rupiah(-1500), "-Rp\u{a0}1.500");
    }
}
