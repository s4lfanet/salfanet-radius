//! The company's public details, shown on login pages and in the apps before
//! anyone has signed in.

use serde::Serialize;
use serde_json::{Map, Value};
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

/// The login pages' view of the company, built the way the legacy route builds it,
/// including its JavaScript `||`: an empty string counts as missing.
pub async fn public_profile(pool: &MySqlPool) -> Result<Map<String, Value>, sqlx::Error> {
    let row = sqlx::query(
        "SELECT name, logo, phone, poweredBy, footerAdmin, footerCustomer, footerTechnician,
                footerAgent, footerCollector, timezone, speedtestUrl
         FROM companies LIMIT 1",
    )
    .fetch_optional(pool)
    .await?;
    // `company?.field || fallback`: no row, NULL and '' all give the fallback.
    let text = |column: &str| -> Result<Option<String>, sqlx::Error> {
        Ok(match &row {
            Some(row) => row
                .try_get::<Option<String>, _>(column)?
                .filter(|v| !v.is_empty()),
            None => None,
        })
    };
    let or_text = |value: Option<String>, fallback: &str| {
        Value::String(value.unwrap_or_else(|| fallback.to_owned()))
    };
    let or_null = |value: Option<String>| value.map_or(Value::Null, Value::String);
    let mut company = Map::new();
    company.insert("name".to_owned(), or_text(text("name")?, ""));
    company.insert("logo".to_owned(), or_null(text("logo")?));
    company.insert("phone".to_owned(), or_null(text("phone")?));
    company.insert("poweredBy".to_owned(), or_text(text("poweredBy")?, ""));
    for key in [
        "footerAdmin",
        "footerCustomer",
        "footerTechnician",
        "footerAgent",
        "footerCollector",
    ] {
        company.insert(key.to_owned(), or_null(text(key)?));
    }
    company.insert(
        "timezone".to_owned(),
        or_text(text("timezone")?, "Asia/Jakarta"),
    );
    company.insert("speedtestUrl".to_owned(), or_null(text("speedtestUrl")?));
    Ok(company)
}

/// What the legacy route answers (with status 200) when reading fails. It leaves
/// out `speedtestUrl`, which the normal answer has.
pub fn public_profile_unavailable() -> Map<String, Value> {
    let mut company = public_profile_blank();
    company.remove("speedtestUrl");
    company
}

fn public_profile_blank() -> Map<String, Value> {
    let mut company = Map::new();
    company.insert("name".to_owned(), Value::String(String::new()));
    company.insert("logo".to_owned(), Value::Null);
    company.insert("phone".to_owned(), Value::Null);
    company.insert("poweredBy".to_owned(), Value::String(String::new()));
    for key in [
        "footerAdmin",
        "footerCustomer",
        "footerTechnician",
        "footerAgent",
        "footerCollector",
    ] {
        company.insert(key.to_owned(), Value::Null);
    }
    company.insert(
        "timezone".to_owned(),
        Value::String("Asia/Jakarta".to_owned()),
    );
    company.insert("speedtestUrl".to_owned(), Value::Null);
    company
}

/// `findFirst` without an order: the first row the table gives.
///
/// `bankAccounts` is read as text: on MySQL 8 the column is a real `JSON` type, which sqlx will not decode as a
/// string (MariaDB stores it as `LONGTEXT`, so the mistake only shows on MySQL).
pub async fn public_info(pool: &MySqlPool) -> Result<Option<PublicInfo>, sqlx::Error> {
    let Some(row) = sqlx::query(
        "SELECT name, phone, email, address, logo, poweredBy, timezone, baseUrl, adminPhone,
                footerAdmin, footerCustomer, footerTechnician, footerAgent, isolationMessage,
                CAST(bankAccounts AS CHAR) AS bankAccounts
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

/// What the legacy `GET /api/settings/company` answers when there is no row,
/// and with status 500 when reading fails: five keys, in this order.
pub fn settings_fallback() -> Value {
    let mut company = Map::new();
    company.insert(
        "name".to_owned(),
        Value::String("SALFANET RADIUS".to_owned()),
    );
    for key in ["logo", "address", "phone", "email"] {
        company.insert(key.to_owned(), Value::Null);
    }
    Value::Object(company)
}

/// The company row as the legacy settings route selects it (`findFirst`, no
/// order), or the fallback when the table is empty. Key order follows the
/// select list; the comparer decides whether Prisma agrees.
pub async fn settings(pool: &MySqlPool) -> Result<Value, sqlx::Error> {
    let Some(row) =
        sqlx::query("SELECT id, name, logo, address, phone, email, baseUrl FROM companies LIMIT 1")
            .fetch_optional(pool)
            .await?
    else {
        return Ok(settings_fallback());
    };
    let mut company = Map::new();
    company.insert("id".to_owned(), Value::String(row.try_get("id")?));
    company.insert("name".to_owned(), Value::String(row.try_get("name")?));
    for key in ["logo", "address", "phone", "email", "baseUrl"] {
        let value: Option<String> = row.try_get(key)?;
        company.insert(key.to_owned(), value.map_or(Value::Null, Value::String));
    }
    Ok(Value::Object(company))
}
