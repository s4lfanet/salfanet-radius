//! Read models. Field names, nullability and ordering reproduce what the
//! legacy Prisma queries return, because web and Flutter clients depend on it.

pub mod activity;
pub mod catalog;
pub mod customers;
pub mod dashboard;
pub mod installers;
pub mod invoices;
mod json;
mod online;
pub mod period;
pub mod routers;
