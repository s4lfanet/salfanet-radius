//! The invoice list: filters from `billing/invoice-filter.service.ts`, rows,
//! tab counters, and the per-installer summary.

use std::collections::BTreeMap;

use chrono::NaiveDateTime;
use serde::Serialize;
use serde_json::Value;
use sqlx::{FromRow, MySql, MySqlPool, QueryBuilder, Row, mysql::MySqlRow};

use crate::{installers::InstallerFilter, json};

const UNASSIGNED_LABEL: &str = "Belum ditentukan";

#[derive(Debug, PartialEq, Eq)]
pub enum StatusFilter {
    Any,
    /// `UNPAID` and `PENDING` both mean pending or overdue.
    Unpaid,
    Exactly(&'static str),
}

impl StatusFilter {
    pub fn parse(value: Option<&str>) -> Self {
        match value {
            Some("UNPAID" | "PENDING") => Self::Unpaid,
            Some("PAID") => Self::Exactly("PAID"),
            Some("OVERDUE") => Self::Exactly("OVERDUE"),
            Some("CANCELLED") => Self::Exactly("CANCELLED"),
            // `all` and unknown values do not filter.
            _ => Self::Any,
        }
    }
}

type Range = (NaiveDateTime, NaiveDateTime);

pub struct Filter {
    pub status: StatusFilter,
    /// Applies to `paidAt` when the status is exactly PAID, else to `dueDate`.
    pub month: Option<Range>,
    pub created: Option<Range>,
    pub user_id: Option<String>,
    pub search: Option<String>,
    pub installer: InstallerFilter,
}

const FROM: &str = " FROM invoices i
     LEFT JOIN pppoe_users u ON u.id = i.userId
     LEFT JOIN installers ins ON ins.id = u.installer_id";

fn push_installer(query: &mut QueryBuilder<MySql>, installer: &InstallerFilter) {
    match installer {
        InstallerFilter::All => {}
        // Invoices without a customer have no installer either.
        InstallerFilter::Unassigned => {
            query.push(" AND (i.userId IS NULL OR u.installer_id IS NULL)");
        }
        InstallerFilter::One(id) => {
            query.push(" AND u.installer_id = ").push_bind(id.clone());
        }
    }
}

impl Filter {
    fn push_where(&self, query: &mut QueryBuilder<MySql>) {
        query.push(" WHERE 1 = 1");
        if let Some((from, to)) = self.month {
            let column = if self.status == StatusFilter::Exactly("PAID") {
                " AND i.paidAt BETWEEN "
            } else {
                " AND i.dueDate BETWEEN "
            };
            query
                .push(column)
                .push_bind(from)
                .push(" AND ")
                .push_bind(to);
        }
        if let Some((from, to)) = self.created {
            query
                .push(" AND i.createdAt BETWEEN ")
                .push_bind(from)
                .push(" AND ")
                .push_bind(to);
        }
        match self.status {
            StatusFilter::Any => {}
            StatusFilter::Unpaid => {
                query.push(" AND i.status IN ('PENDING', 'OVERDUE')");
            }
            StatusFilter::Exactly(status) => {
                query.push(" AND i.status = ").push_bind(status);
            }
        }
        if let Some(id) = &self.user_id {
            query.push(" AND i.userId = ").push_bind(id.clone());
        }
        if let Some(search) = &self.search {
            // Prisma `contains` passes `%` and `_` through as wildcards.
            let pattern = format!("%{search}%");
            let columns = [
                "i.invoiceNumber",
                "i.customerName",
                "i.customerUsername",
                "i.customerPhone",
                "u.name",
                "u.username",
                "u.phone",
            ];
            query.push(" AND (");
            for (n, column) in columns.into_iter().enumerate() {
                query
                    .push(if n == 0 { "" } else { " OR " })
                    .push(column)
                    .push(" LIKE ")
                    .push_bind(pattern.clone());
            }
            query.push(")");
        }
        push_installer(query, &self.installer);
    }
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Invoice {
    id: String,
    invoice_number: String,
    user_id: Option<String>,
    amount: i32,
    status: String,
    #[serde(serialize_with = "json::utc")]
    due_date: NaiveDateTime,
    #[serde(serialize_with = "json::utc_option")]
    paid_at: Option<NaiveDateTime>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    payment_link: Option<String>,
    payment_token: Option<String>,
    customer_name: Option<String>,
    customer_phone: Option<String>,
    customer_email: Option<String>,
    customer_username: Option<String>,
    sent_reminders: Option<String>,
    notes: Option<String>,
    paid_by_id: Option<String>,
    payment_method: Option<String>,
    collector_proof: Option<String>,
    discount_reason: Option<String>,
    discount_by_id: Option<String>,
    settlement_confirmed_by_id: Option<String>,
    #[serde(serialize_with = "json::utc_option")]
    settlement_confirmed_at: Option<NaiveDateTime>,
    invoice_type: String,
    base_amount: Option<i32>,
    #[serde(serialize_with = "json::decimal_option")]
    tax_rate: Option<String>,
    #[sqlx(skip)]
    additional_fees: Option<Value>,
    addon_amount: i32,
    #[sqlx(skip)]
    user: Option<Customer>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Customer {
    customer_id: Option<String>,
    name: String,
    phone: String,
    email: Option<String>,
    username: String,
    profile: Option<Named>,
    area: Option<Reference>,
    installer: Option<Reference>,
}

#[derive(Serialize)]
struct Named {
    name: String,
}

#[derive(Serialize)]
struct Reference {
    id: String,
    name: String,
}

fn reference(row: &MySqlRow, id: &str, name: &str) -> Result<Option<Reference>, sqlx::Error> {
    let id: Option<String> = row.try_get(id)?;
    let name: Option<String> = row.try_get(name)?;
    Ok(id.zip(name).map(|(id, name)| Reference { id, name }))
}

fn invoice(row: &MySqlRow) -> Result<Invoice, sqlx::Error> {
    let mut invoice = Invoice::from_row(row)?;
    let fees: Option<String> = row.try_get("additionalFees")?;
    invoice.additional_fees = json::column(fees)?;
    let found: Option<String> = row.try_get("c_id")?;
    if found.is_some() {
        invoice.user = Some(Customer {
            customer_id: row.try_get("c_customerId")?,
            name: row.try_get("c_name")?,
            phone: row.try_get("c_phone")?,
            email: row.try_get("c_email")?,
            username: row.try_get("c_username")?,
            profile: row
                .try_get::<Option<String>, _>("c_profile")?
                .map(|name| Named { name }),
            area: reference(row, "a_id", "a_name")?,
            installer: reference(row, "n_id", "n_name")?,
        });
    }
    Ok(invoice)
}

pub async fn page(
    pool: &MySqlPool,
    filter: &Filter,
    by_installer: bool,
    offset: u64,
    limit: u64,
) -> Result<Vec<Invoice>, sqlx::Error> {
    let mut query = QueryBuilder::new(
        "SELECT i.id, i.invoiceNumber, i.userId, i.amount, i.status, i.dueDate, i.paidAt,
                i.createdAt, i.updatedAt, i.paymentLink, i.paymentToken, i.customerName,
                i.customerPhone, i.customerEmail, i.customerUsername, i.sentReminders, i.notes,
                i.paid_by_id AS paidById, i.paymentMethod, i.collectorProof, i.discountReason,
                i.discount_by_id AS discountById,
                i.settlement_confirmed_by AS settlementConfirmedById,
                i.settlement_confirmed_at AS settlementConfirmedAt, i.invoiceType, i.baseAmount,
                CAST(i.taxRate AS CHAR) AS taxRate,
                CAST(i.additionalFees AS CHAR) AS additionalFees, i.addonAmount,
                u.id AS c_id, u.customer_id AS c_customerId, u.name AS c_name,
                u.phone AS c_phone, u.email AS c_email, u.username AS c_username,
                p.name AS c_profile, a.id AS a_id, a.name AS a_name,
                ins.id AS n_id, ins.name AS n_name",
    );
    query.push(FROM).push(
        " LEFT JOIN pppoe_profiles p ON p.id = u.profileId
          LEFT JOIN pppoe_areas a ON a.id = u.areaId",
    );
    filter.push_where(&mut query);
    query.push(if by_installer {
        " ORDER BY ins.name ASC, i.createdAt DESC, i.id ASC"
    } else {
        " ORDER BY i.createdAt DESC"
    });
    query
        .push(" LIMIT ")
        .push_bind(limit)
        .push(" OFFSET ")
        .push_bind(offset);
    let rows = query.build().fetch_all(pool).await?;
    rows.iter().map(invoice).collect()
}

pub async fn count(pool: &MySqlPool, filter: &Filter) -> Result<i64, sqlx::Error> {
    let mut query = QueryBuilder::new("SELECT COUNT(*)");
    query.push(FROM);
    filter.push_where(&mut query);
    query.build_query_scalar().fetch_one(pool).await
}

/// Tab counters. They follow the installer filter only, because status and
/// month are what the tabs themselves choose.
#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Stats {
    total: i64,
    unpaid: i64,
    paid: i64,
    pending: i64,
    overdue: i64,
    total_unpaid_amount: i64,
    total_paid_amount: i64,
}

pub async fn stats(pool: &MySqlPool, installer: &InstallerFilter) -> Result<Stats, sqlx::Error> {
    let mut query = QueryBuilder::new(
        "SELECT COUNT(*) AS total,
           CAST(COALESCE(SUM(i.status IN ('PENDING', 'OVERDUE')), 0) AS SIGNED) AS unpaid,
           CAST(COALESCE(SUM(i.status = 'PAID'), 0) AS SIGNED) AS paid,
           CAST(COALESCE(SUM(i.status = 'PENDING'), 0) AS SIGNED) AS pending,
           CAST(COALESCE(SUM(i.status = 'OVERDUE'), 0) AS SIGNED) AS overdue,
           CAST(COALESCE(SUM(IF(i.status IN ('PENDING', 'OVERDUE'), i.amount, 0)), 0) AS SIGNED)
             AS totalUnpaidAmount,
           CAST(COALESCE(SUM(IF(i.status = 'PAID', i.amount, 0)), 0) AS SIGNED) AS totalPaidAmount",
    );
    query.push(FROM).push(" WHERE 1 = 1");
    push_installer(&mut query, installer);
    query.build_query_as().fetch_one(pool).await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallerGroup {
    installer_id: Option<String>,
    name: String,
    count: i64,
    amount: i64,
}

/// Same filter as the list. Unassigned first, then installers by name in the
/// database collation.
pub async fn by_installer(
    pool: &MySqlPool,
    filter: &Filter,
) -> Result<Vec<InstallerGroup>, sqlx::Error> {
    let mut query = QueryBuilder::new(
        "SELECT ins.id AS installerId, ins.name AS name, COUNT(*) AS count,
                CAST(COALESCE(SUM(i.amount), 0) AS SIGNED) AS amount",
    );
    query.push(FROM);
    filter.push_where(&mut query);
    query.push(" GROUP BY ins.id, ins.name ORDER BY ins.id IS NOT NULL, ins.name");
    let rows = query.build().fetch_all(pool).await?;

    rows.iter()
        .map(|row| {
            Ok(InstallerGroup {
                installer_id: row.try_get("installerId")?,
                name: row
                    .try_get::<Option<String>, _>("name")?
                    .unwrap_or_else(|| UNASSIGNED_LABEL.to_owned()),
                count: row.try_get("count")?,
                amount: row.try_get("amount")?,
            })
        })
        .collect()
}

/// Pending and overdue invoices per customer; customers without any are absent.
pub async fn unpaid_counts(
    pool: &MySqlPool,
    user_ids: Vec<String>,
) -> Result<BTreeMap<String, i64>, sqlx::Error> {
    let mut query = QueryBuilder::new(
        "SELECT userId, COUNT(*) FROM invoices
         WHERE status IN ('PENDING', 'OVERDUE') AND userId IN (",
    );
    let mut list = query.separated(", ");
    for id in user_ids {
        list.push_bind(id);
    }
    list.push_unseparated(") GROUP BY userId");
    let rows: Vec<(String, i64)> = query.build_query_as().fetch_all(pool).await?;
    Ok(rows.into_iter().collect())
}
