//! What the admin shell asks for on every page: notifications, manual payment
//! proofs and new registrations.

use std::collections::BTreeMap;

use chrono::NaiveDateTime;
use serde::Serialize;
use sqlx::{FromRow, MySqlPool, QueryBuilder, Row, mysql::MySqlRow};

use crate::json;

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Notification {
    id: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    kind: String,
    title: String,
    message: String,
    link: Option<String>,
    is_read: bool,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
}

pub struct NotificationFilter {
    pub unread_only: bool,
    pub kind: Option<String>,
    pub since: Option<NaiveDateTime>,
    pub limit: u64,
}

pub async fn notifications(
    pool: &MySqlPool,
    filter: &NotificationFilter,
) -> Result<Vec<Notification>, sqlx::Error> {
    let mut query = QueryBuilder::new(
        "SELECT id, `type`, title, message, link, isRead, createdAt FROM notifications
         WHERE 1 = 1",
    );
    if filter.unread_only {
        query.push(" AND isRead = 0");
    }
    if let Some(kind) = &filter.kind {
        query.push(" AND `type` = ").push_bind(kind.clone());
    }
    if let Some(since) = filter.since {
        query.push(" AND createdAt >= ").push_bind(since);
    }
    query
        .push(" ORDER BY createdAt DESC LIMIT ")
        .push_bind(filter.limit);
    query.build_query_as().fetch_all(pool).await
}

pub async fn unread_notifications(pool: &MySqlPool) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar("SELECT COUNT(*) FROM notifications WHERE isRead = 0")
        .fetch_one(pool)
        .await
}

/// Notification counts by type, over all notifications.
pub async fn notification_types(pool: &MySqlPool) -> Result<BTreeMap<String, i64>, sqlx::Error> {
    let rows: Vec<(String, i64)> =
        sqlx::query_as("SELECT `type`, COUNT(*) FROM notifications GROUP BY `type`")
            .fetch_all(pool)
            .await?;
    Ok(rows.into_iter().collect())
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct ManualPayment {
    id: String,
    user_id: String,
    invoice_id: String,
    #[serde(serialize_with = "json::decimal")]
    amount: String,
    #[serde(serialize_with = "json::utc")]
    payment_date: NaiveDateTime,
    bank_name: String,
    account_number: Option<String>,
    account_name: String,
    receipt_image: Option<String>,
    notes: Option<String>,
    status: String,
    approved_by: Option<String>,
    #[serde(serialize_with = "json::utc_option")]
    approved_at: Option<NaiveDateTime>,
    rejection_reason: Option<String>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    #[sqlx(skip)]
    invoice: Option<PaymentInvoice>,
    #[sqlx(skip)]
    user: Option<Payer>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PaymentInvoice {
    invoice_number: String,
    amount: i32,
    #[serde(serialize_with = "json::utc")]
    due_date: NaiveDateTime,
    status: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Payer {
    id: String,
    customer_id: Option<String>,
    username: String,
    name: String,
    phone: String,
    email: Option<String>,
}

fn manual_payment(row: &MySqlRow) -> Result<ManualPayment, sqlx::Error> {
    let mut payment = ManualPayment::from_row(row)?;
    // Both relations are required foreign keys.
    payment.invoice = Some(PaymentInvoice {
        invoice_number: row.try_get("i_number")?,
        amount: row.try_get("i_amount")?,
        due_date: row.try_get("i_due")?,
        status: row.try_get("i_status")?,
    });
    payment.user = Some(Payer {
        id: payment.user_id.clone(),
        customer_id: row.try_get("u_customerId")?,
        username: row.try_get("u_username")?,
        name: row.try_get("u_name")?,
        phone: row.try_get("u_phone")?,
        email: row.try_get("u_email")?,
    });
    Ok(payment)
}

pub struct ManualPaymentFilter {
    pub user_id: Option<String>,
    pub status: Option<&'static str>,
    pub created: Option<(NaiveDateTime, NaiveDateTime)>,
}

pub async fn manual_payments(
    pool: &MySqlPool,
    filter: &ManualPaymentFilter,
) -> Result<Vec<ManualPayment>, sqlx::Error> {
    let mut query = QueryBuilder::new(
        "SELECT m.id, m.userId, m.invoiceId, CAST(m.amount AS CHAR) AS amount, m.paymentDate,
                m.bankName, m.accountNumber, m.accountName, m.receiptImage, m.notes, m.status,
                m.approvedBy, m.approvedAt, m.rejectionReason, m.createdAt, m.updatedAt,
                i.invoiceNumber AS i_number, i.amount AS i_amount, i.dueDate AS i_due,
                i.status AS i_status, u.customer_id AS u_customerId, u.username AS u_username,
                u.name AS u_name, u.phone AS u_phone, u.email AS u_email
         FROM manual_payments m
         JOIN invoices i ON i.id = m.invoiceId
         JOIN pppoe_users u ON u.id = m.userId
         WHERE 1 = 1",
    );
    if let Some(id) = &filter.user_id {
        query.push(" AND m.userId = ").push_bind(id.clone());
    }
    if let Some(status) = filter.status {
        query.push(" AND m.status = ").push_bind(status);
    }
    if let Some((from, to)) = filter.created {
        query
            .push(" AND m.createdAt BETWEEN ")
            .push_bind(from)
            .push(" AND ")
            .push_bind(to);
    }
    query.push(" ORDER BY m.createdAt DESC");
    let rows = query.build().fetch_all(pool).await?;
    rows.iter().map(manual_payment).collect()
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Registration {
    id: String,
    name: String,
    phone: String,
    email: Option<String>,
    #[serde(serialize_with = "json::number_option")]
    latitude: Option<f64>,
    #[serde(serialize_with = "json::number_option")]
    longitude: Option<f64>,
    address: String,
    profile_id: String,
    #[serde(serialize_with = "json::decimal")]
    installation_fee: String,
    notes: Option<String>,
    referral_code: Option<String>,
    id_card_number: Option<String>,
    id_card_photo: Option<String>,
    area_id: Option<String>,
    status: String,
    rejection_reason: Option<String>,
    invoice_id: Option<String>,
    pppoe_user_id: Option<String>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    #[sqlx(skip)]
    profile: Option<RequestedPlan>,
    #[sqlx(skip)]
    area: Option<Area>,
    #[sqlx(skip)]
    invoice: Option<RegistrationInvoice>,
    #[sqlx(skip)]
    pppoe_user: Option<Account>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RequestedPlan {
    id: String,
    name: String,
    price: i32,
    download_speed: i32,
    upload_speed: i32,
}

#[derive(Serialize)]
struct Area {
    id: String,
    name: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RegistrationInvoice {
    id: String,
    invoice_number: String,
    status: String,
    amount: i32,
}

#[derive(Serialize)]
struct Account {
    id: String,
    username: String,
    status: String,
}

fn registration(row: &MySqlRow) -> Result<Registration, sqlx::Error> {
    let mut found = Registration::from_row(row)?;
    found.profile = Some(RequestedPlan {
        id: found.profile_id.clone(),
        name: row.try_get("p_name")?,
        price: row.try_get("p_price")?,
        download_speed: row.try_get("p_down")?,
        upload_speed: row.try_get("p_up")?,
    });
    if let Some(name) = row.try_get::<Option<String>, _>("a_name")? {
        found.area = found.area_id.clone().map(|id| Area { id, name });
    }
    if let Some(number) = row.try_get::<Option<String>, _>("i_number")? {
        let status = row.try_get("i_status")?;
        let amount = row.try_get("i_amount")?;
        found.invoice = found.invoice_id.clone().map(|id| RegistrationInvoice {
            id,
            invoice_number: number,
            status,
            amount,
        });
    }
    if let Some(username) = row.try_get::<Option<String>, _>("u_username")? {
        let status = row.try_get("u_status")?;
        found.pppoe_user = found.pppoe_user_id.clone().map(|id| Account {
            id,
            username,
            status,
        });
    }
    Ok(found)
}

pub async fn registrations(
    pool: &MySqlPool,
    status: Option<&str>,
    search: Option<&str>,
) -> Result<Vec<Registration>, sqlx::Error> {
    let mut query = QueryBuilder::new(
        "SELECT r.id, r.name, r.phone, r.email, r.latitude, r.longitude, r.address, r.profileId,
                CAST(r.installationFee AS CHAR) AS installationFee, r.notes, r.referralCode,
                r.idCardNumber, r.idCardPhoto, r.areaId, r.status, r.rejectionReason, r.invoiceId,
                r.pppoeUserId, r.createdAt, r.updatedAt,
                p.name AS p_name, p.price AS p_price, p.downloadSpeed AS p_down,
                p.uploadSpeed AS p_up, a.name AS a_name, i.invoiceNumber AS i_number,
                i.status AS i_status, i.amount AS i_amount, u.username AS u_username,
                u.status AS u_status
         FROM registration_requests r
         JOIN pppoe_profiles p ON p.id = r.profileId
         LEFT JOIN pppoe_areas a ON a.id = r.areaId
         LEFT JOIN invoices i ON i.id = r.invoiceId
         LEFT JOIN pppoe_users u ON u.id = r.pppoeUserId
         WHERE 1 = 1",
    );
    if let Some(status) = status {
        query.push(" AND r.status = ").push_bind(status.to_owned());
    }
    if let Some(search) = search {
        let pattern = format!("%{search}%");
        query
            .push(" AND (r.name LIKE ")
            .push_bind(pattern.clone())
            .push(" OR r.phone LIKE ")
            .push_bind(pattern.clone())
            .push(" OR r.email LIKE ")
            .push_bind(pattern)
            .push(")");
    }
    query.push(" ORDER BY r.createdAt DESC");
    let rows = query.build().fetch_all(pool).await?;
    rows.iter().map(registration).collect()
}

/// Registrations per status, over all of them.
pub async fn registration_statuses(pool: &MySqlPool) -> Result<Vec<(String, i64)>, sqlx::Error> {
    sqlx::query_as("SELECT status, COUNT(*) FROM registration_requests GROUP BY status")
        .fetch_all(pool)
        .await
}

/// Marks notifications as read: the given ones, or every unread one.
pub async fn mark_read(pool: &MySqlPool, ids: Option<&[String]>) -> Result<(), sqlx::Error> {
    let mut query = QueryBuilder::new("UPDATE notifications SET isRead = 1 WHERE ");
    match ids {
        None => {
            query.push("isRead = 0");
        }
        Some([]) => return Ok(()),
        Some(ids) => {
            query.push("id IN (");
            let mut list = query.separated(", ");
            for id in ids {
                list.push_bind(id.clone());
            }
            list.push_unseparated(")");
        }
    }
    query.build().execute(pool).await.map(|_| ())
}

pub async fn delete_notifications(pool: &MySqlPool, ids: &[String]) -> Result<(), sqlx::Error> {
    let mut query = QueryBuilder::new("DELETE FROM notifications WHERE id IN (");
    let mut list = query.separated(", ");
    for id in ids {
        list.push_bind(id.clone());
    }
    list.push_unseparated(")");
    query.build().execute(pool).await.map(|_| ())
}

/// `deleteMany({ where: { isRead: true } })`: how many rows went.
pub async fn delete_read_notifications(pool: &MySqlPool) -> Result<u64, sqlx::Error> {
    sqlx::query("DELETE FROM notifications WHERE isRead = 1")
        .execute(pool)
        .await
        .map(|done| done.rows_affected())
}

/// `false` when there is no such notification.
pub async fn delete_notification(pool: &MySqlPool, id: &str) -> Result<bool, sqlx::Error> {
    sqlx::query("DELETE FROM notifications WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await
        .map(|done| done.rows_affected() > 0)
}
