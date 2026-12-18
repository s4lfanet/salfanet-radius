//! Dashboard cards: recent settlements, new customers, income trend.

use std::collections::HashMap;

use chrono::{DateTime, Datelike, Duration, NaiveDate, NaiveDateTime, Utc};
use chrono_tz::Tz;
use serde::Serialize;
use sqlx::{FromRow, MySqlPool, QueryBuilder};

use crate::json;

#[derive(FromRow)]
struct Settlement {
    id: String,
    number: String,
    amount: i32,
    paid_at: NaiveDateTime,
    paid_by: Option<String>,
    customer_name: Option<String>,
    user_name: Option<String>,
    username: Option<String>,
    payment_method: Option<String>,
    gateway_name: Option<String>,
    gateway_provider: Option<String>,
    manual_id: Option<String>,
    manual_bank: Option<String>,
    manual_approver: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Activity {
    id: String,
    invoice_number: String,
    customer_name: String,
    customer_username: Option<String>,
    amount: i32,
    #[serde(serialize_with = "json::utc")]
    paid_at: NaiveDateTime,
    method_label: &'static str,
    actor_label: String,
}

/// JavaScript `a || b`: an empty string also falls through.
fn first_filled<const N: usize>(values: [Option<String>; N]) -> Option<String> {
    values.into_iter().flatten().find(|v| !v.is_empty())
}

struct Actor {
    name: String,
    role: String,
}

/// How an invoice was settled and by whom, in the dashboard's wording.
fn describe(s: &Settlement, actors: &HashMap<String, Actor>) -> (&'static str, String) {
    if let Some(method) = &s.payment_method {
        let gateway = first_filled([s.gateway_name.clone(), s.gateway_provider.clone()])
            .unwrap_or_else(|| method.clone());
        return (
            "online",
            format!("Dibayar online via {gateway} oleh pelanggan"),
        );
    }
    let actor = |id: &Option<String>| id.as_ref().and_then(|id| actors.get(id));
    if s.manual_id.is_some() {
        let bank = s.manual_bank.as_deref().unwrap_or_default();
        let label = match actor(&s.manual_approver) {
            Some(a) => format!("Transfer manual ({bank}) disetujui oleh {}", a.name),
            None => format!("Transfer manual ({bank}) disetujui admin"),
        };
        return ("transfer", label);
    }
    if s.paid_by.as_ref().is_some_and(|id| !id.is_empty()) {
        return match actor(&s.paid_by) {
            Some(a) if a.role == "COLLECTOR" => {
                ("collector", format!("Dilunaskan oleh kolektor {}", a.name))
            }
            Some(a) => ("admin", format!("Ditandai lunas oleh admin {}", a.name)),
            None => ("admin", "Ditandai lunas manual".to_owned()),
        };
    }
    ("other", "Pembayaran tercatat".to_owned())
}

pub async fn payment_activity(pool: &MySqlPool, limit: u64) -> Result<Vec<Activity>, sqlx::Error> {
    // `payments.invoiceId` is unique; the latest approved transfer is picked
    // by a correlated subquery.
    let rows: Vec<Settlement> = sqlx::query_as(
        "SELECT i.id, i.invoiceNumber AS number, i.amount, i.paidAt AS paid_at,
                i.paid_by_id AS paid_by, i.customerName AS customer_name, u.name AS user_name,
                u.username, p.method AS payment_method, g.name AS gateway_name,
                g.provider AS gateway_provider, m.id AS manual_id, m.bankName AS manual_bank,
                m.approvedBy AS manual_approver
         FROM invoices i
         LEFT JOIN pppoe_users u ON u.id = i.userId
         LEFT JOIN payments p ON p.invoiceId = i.id
         LEFT JOIN payment_gateways g ON g.id = p.gatewayId
         LEFT JOIN manual_payments m ON m.id = (
             SELECT x.id FROM manual_payments x
             WHERE x.invoiceId = i.id AND x.status = 'APPROVED'
             ORDER BY x.approvedAt DESC LIMIT 1)
         WHERE i.status = 'PAID' AND i.paidAt IS NOT NULL
         ORDER BY i.paidAt DESC LIMIT ?",
    )
    .bind(limit)
    .fetch_all(pool)
    .await?;

    let wanted: Vec<&String> = rows
        .iter()
        .flat_map(|r| [r.paid_by.as_ref(), r.manual_approver.as_ref()])
        .flatten()
        .collect();
    let mut actors = HashMap::new();
    if !wanted.is_empty() {
        let mut query = QueryBuilder::new("SELECT id, name, role FROM admin_users WHERE id IN (");
        let mut list = query.separated(", ");
        for id in wanted {
            list.push_bind(id.clone());
        }
        list.push_unseparated(")");
        let found: Vec<(String, String, String)> = query.build_query_as().fetch_all(pool).await?;
        actors.extend(
            found
                .into_iter()
                .map(|(id, name, role)| (id, Actor { name, role })),
        );
    }

    Ok(rows
        .into_iter()
        .map(|s| {
            let (method_label, actor_label) = describe(&s, &actors);
            Activity {
                customer_name: first_filled([s.user_name.clone(), s.customer_name.clone()])
                    .unwrap_or_else(|| "-".to_owned()),
                customer_username: first_filled([s.username.clone()]),
                id: s.id,
                invoice_number: s.number,
                amount: s.amount,
                paid_at: s.paid_at,
                method_label,
                actor_label,
            }
        })
        .collect())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NewCustomer {
    id: String,
    name: String,
    username: String,
    phone: String,
    status: String,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    subscription_type: String,
    profile: Option<Named>,
    area: Option<Named>,
}

#[derive(Serialize)]
struct Named {
    name: String,
}

#[derive(FromRow)]
struct NewCustomerRow {
    id: String,
    name: String,
    username: String,
    phone: String,
    status: String,
    created_at: NaiveDateTime,
    subscription_type: String,
    profile: Option<String>,
    area: Option<String>,
}

/// The calendar month `year`-`month` (1-based, may overflow like `Date.UTC`)
/// in UTC, ending at 23:59:59 as the legacy count does.
pub fn utc_month(year: i32, month: i32) -> Option<(NaiveDate, NaiveDateTime, NaiveDateTime)> {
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
    Some((
        first,
        first.and_hms_opt(0, 0, 0)?,
        last.and_hms_opt(23, 59, 59)?,
    ))
}

pub fn current_month(zone: Tz, now: DateTime<Utc>) -> (i32, u32) {
    let local = now.with_timezone(&zone);
    (local.year(), local.month())
}

pub async fn new_customers(
    pool: &MySqlPool,
    from: NaiveDateTime,
    to: NaiveDateTime,
) -> Result<Vec<NewCustomer>, sqlx::Error> {
    let rows: Vec<NewCustomerRow> = sqlx::query_as(
        "SELECT u.id, u.name, u.username, u.phone, u.status, u.createdAt AS created_at,
                u.subscriptionType AS subscription_type, p.name AS profile, a.name AS area
         FROM pppoe_users u
         LEFT JOIN pppoe_profiles p ON p.id = u.profileId
         LEFT JOIN pppoe_areas a ON a.id = u.areaId
         WHERE u.createdAt BETWEEN ? AND ?
         ORDER BY u.createdAt DESC",
    )
    .bind(from)
    .bind(to)
    .fetch_all(pool)
    .await?;
    Ok(rows
        .into_iter()
        .map(|r| NewCustomer {
            id: r.id,
            name: r.name,
            username: r.username,
            phone: r.phone,
            status: r.status,
            created_at: r.created_at,
            subscription_type: r.subscription_type,
            profile: r.profile.map(|name| Named { name }),
            area: r.area.map(|name| Named { name }),
        })
        .collect())
}

const MONTHS: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

#[derive(Serialize)]
pub struct Day {
    date: String,
    label: String,
    income: i64,
    expense: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Totals {
    income: i64,
    expense: i64,
    previous_income: i64,
}

/// Daily ledger totals for the last `days` days in `zone`, and the income of
/// the period before.
pub async fn revenue_trend(
    pool: &MySqlPool,
    zone: Tz,
    days: i64,
) -> Result<(Vec<Day>, Totals), sqlx::Error> {
    let now = Utc::now();
    let day_of = |instant: DateTime<Utc>| instant.with_timezone(&zone).date_naive();
    let ago = |n: i64| day_of(now - Duration::days(n));

    let rows: Vec<(String, i32, NaiveDateTime)> =
        sqlx::query_as("SELECT type, amount, date FROM transactions WHERE date BETWEEN ? AND ?")
            .bind((now - Duration::days(2 * days + 1)).naive_utc())
            .bind(now.naive_utc())
            .fetch_all(pool)
            .await?;

    let mut income: HashMap<NaiveDate, i64> = HashMap::new();
    let mut expense: HashMap<NaiveDate, i64> = HashMap::new();
    for (kind, amount, date) in rows {
        let bucket = if kind == "INCOME" {
            &mut income
        } else {
            &mut expense
        };
        *bucket.entry(day_of(date.and_utc())).or_default() += i64::from(amount);
    }

    let on = |bucket: &HashMap<NaiveDate, i64>, day| bucket.get(&day).copied().unwrap_or_default();
    let series: Vec<Day> = (0..days)
        .rev()
        .map(|n| {
            let day = ago(n);
            let month = MONTHS[day.month0() as usize];
            Day {
                date: day.format("%Y-%m-%d").to_string(),
                label: format!("{} {month}", day.day()),
                income: on(&income, day),
                expense: on(&expense, day),
            }
        })
        .collect();
    let totals = Totals {
        income: series.iter().map(|d| d.income).sum(),
        expense: series.iter().map(|d| d.expense).sum(),
        previous_income: (days..2 * days).map(|n| on(&income, ago(n))).sum(),
    };
    Ok((series, totals))
}
