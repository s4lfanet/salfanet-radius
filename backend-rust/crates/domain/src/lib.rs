//! Read models. Field names, nullability and ordering reproduce what the
//! legacy Prisma queries return, because web and Flutter clients depend on it.

pub mod activity;
pub mod analytics;
pub mod areas;
pub mod audit;
pub mod banners;
mod calendar;
pub mod catalog;
pub mod company;
pub mod customers;
pub mod dashboard;
pub mod installers;
pub mod invoices;
mod json;
mod online;
pub mod overview;
pub mod period;
pub mod role_templates;
pub mod routers;
