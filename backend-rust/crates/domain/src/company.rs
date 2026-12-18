//! The company's public details, shown on login pages and in the apps before
//! anyone has signed in.

use serde::Serialize;
use serde_json::Value;
use sqlx::{MySqlPool, Row};

use crate::json;

/// Field order follows the legacy response.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicInfo {
    name: String,
    phone: Option<String>,
    email: Option<String>,
    address: Option<String>,
    logo: Option<String>,
    powered_by: Option<String>,
    timezone: Option<String>,
    base_url: Option<String>,
    admin_phone: Option<String>,
    footer_admin: Option<String>,
    footer_customer: Option<String>,
    footer_technician: Option<String>,
    footer_agent: Option<String>,
    isolation_message: Option<String>,
    bank_accounts: Option<Value>,
}

/// `findFirst` without an order: the first row the table gives.
pub async fn public_info(pool: &MySqlPool) -> Result<Option<PublicInfo>, sqlx::Error> {
    let Some(row) = sqlx::query(
        "SELECT name, phone, email, address, logo, poweredBy, timezone, baseUrl, adminPhone,
                footerAdmin, footerCustomer, footerTechnician, footerAgent, isolationMessage,
                bankAccounts
         FROM companies LIMIT 1",
    )
    .fetch_optional(pool)
    .await?
    else {
        return Ok(None);
    };
    Ok(Some(PublicInfo {
        name: row.try_get("name")?,
        phone: row.try_get("phone")?,
        email: row.try_get("email")?,
        address: row.try_get("address")?,
        logo: row.try_get("logo")?,
        powered_by: row.try_get("poweredBy")?,
        timezone: row.try_get("timezone")?,
        base_url: row.try_get("baseUrl")?,
        admin_phone: row.try_get("adminPhone")?,
        footer_admin: row.try_get("footerAdmin")?,
        footer_customer: row.try_get("footerCustomer")?,
        footer_technician: row.try_get("footerTechnician")?,
        footer_agent: row.try_get("footerAgent")?,
        isolation_message: row.try_get("isolationMessage")?,
        bank_accounts: json::column(row.try_get("bankAccounts")?)?,
    }))
}
