//! The promo banners of the customer slideshow.

use serde::Serialize;
use sqlx::{FromRow, MySqlPool};

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Banner {
    id: String,
    image_url: String,
    link_url: Option<String>,
    title: Option<String>,
}

/// Active banners in display order. The legacy query orders by `order` and then
/// newest first and has nothing after that, so banners that tie on both come in
/// whatever order the database gives; the same query is sent here.
pub async fn active(pool: &MySqlPool) -> Result<Vec<Banner>, sqlx::Error> {
    sqlx::query_as(
        "SELECT id, imageUrl, linkUrl, title FROM promo_banners
         WHERE isActive = 1 ORDER BY `order` ASC, createdAt DESC",
    )
    .fetch_all(pool)
    .await
}
