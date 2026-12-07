//! Read models. Field names, nullability and ordering reproduce what the
//! legacy Prisma queries return, because web and Flutter clients depend on it.

pub mod catalog;
mod json;
pub mod routers;
