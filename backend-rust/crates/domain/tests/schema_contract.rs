//! Schema contract: every column the Rust SQL names for the area tables must exist in the Prisma schema that Node
//! migrates (`prisma db push`). If a Node change removes or renames one, Rust answers 500 for `GET /api/pppoe/areas`
//! and, because Nginx falls back to Node only on 502/503/504, does NOT fall back. This test fails the CI run first.
//!
//! It reads `backend/prisma/schema.prisma` and every SQL string literal in `crates/domain/src` that mentions
//! `pppoe_areas`, and checks the columns of `pppoe_areas` and `pppoe_users` (the two tables the area endpoint reads).
//! Qualified references (`a.name`) are always checked; unqualified ones only when the statement names one table.
//! No database and no new dependency: plain text parsing. (docs/rust-migration/27)
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

const WATCHED: [&str; 2] = ["pppoe_areas", "pppoe_users"];
const SCALARS: [&str; 9] = [
    "String", "Int", "BigInt", "Float", "Decimal", "Boolean", "DateTime", "Json", "Bytes",
];
const KEYWORDS: [&str; 40] = [
    "SELECT", "FROM", "WHERE", "AND", "OR", "NOT", "ORDER", "BY", "ASC", "DESC", "LIMIT", "OFFSET",
    "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "EXISTS", "COUNT", "AS", "IS", "NULL",
    "IN", "LIKE", "DISTINCT", "JOIN", "LEFT", "RIGHT", "INNER", "ON", "GROUP", "HAVING", "TRUE",
    "FALSE", "COALESCE", "MAX", "MIN", "SUM", "CASE",
];

type Schema = HashMap<String, HashSet<String>>;

fn repo_file(rel: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../..")
        .join(rel)
}

/// table name -> column names, for scalar and enum fields (relation fields are not columns).
fn parse_schema(text: &str) -> Schema {
    let mut models: Vec<(String, Vec<String>)> = Vec::new();
    let mut current: Option<(String, Vec<String>)> = None;
    for line in text.lines() {
        let line = line.trim();
        if let (None, Some(rest)) = (
            current.as_ref(),
            line.strip_prefix("model ").filter(|_| line.ends_with('{')),
        ) {
            let name = rest
                .split_whitespace()
                .next()
                .unwrap_or_default()
                .to_string();
            current = Some((name, Vec::new()));
        } else if line == "}" {
            if let Some(m) = current.take() {
                models.push(m);
            }
        } else if let Some((_, lines)) = current.as_mut()
            && !line.is_empty()
            && !line.starts_with("//")
        {
            lines.push(line.to_string());
        }
    }
    let model_names: HashSet<String> = models.iter().map(|(n, _)| n.clone()).collect();
    let mut schema = Schema::new();
    for (name, lines) in models {
        let mut table = name.clone();
        let mut cols = HashSet::new();
        for line in &lines {
            if let Some(rest) = line.strip_prefix("@@map(\"") {
                table = rest.split('"').next().unwrap_or_default().to_string();
                continue;
            }
            if line.starts_with("@@") {
                continue;
            }
            let mut parts = line.split_whitespace();
            let (Some(field), Some(ty)) = (parts.next(), parts.next()) else {
                continue;
            };
            let base = ty.trim_end_matches('?');
            if base.ends_with("[]") || line.contains("@relation") || model_names.contains(base) {
                continue;
            }
            let _ = SCALARS.contains(&base); // enums and scalars are both columns
            let column = line
                .split("@map(\"")
                .nth(1)
                .and_then(|r| r.split('"').next())
                .unwrap_or(field);
            cols.insert(column.to_string());
        }
        schema.insert(table, cols);
    }
    schema
}

/// String literals of a Rust source, comments skipped.
fn literals(src: &str) -> Vec<String> {
    let chars: Vec<char> = src.chars().collect();
    let (mut out, mut i) = (Vec::new(), 0);
    while i < chars.len() {
        if chars[i] == '/' && chars.get(i + 1) == Some(&'/') {
            while i < chars.len() && chars[i] != '\n' {
                i += 1;
            }
        } else if chars[i] == '"' {
            let mut s = String::new();
            i += 1;
            while i < chars.len() && chars[i] != '"' {
                if chars[i] == '\\' {
                    i += 1;
                    if chars.get(i) == Some(&'\n') {
                        while chars.get(i).is_some_and(|c| c.is_whitespace()) {
                            i += 1;
                        }
                        continue;
                    }
                }
                if let Some(c) = chars.get(i) {
                    s.push(*c);
                }
                i += 1;
            }
            out.push(s);
            i += 1;
        } else {
            i += 1;
        }
    }
    out
}

fn tokens(sql: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    for c in sql.chars() {
        if c.is_alphanumeric() || c == '_' || c == '.' {
            cur.push(c);
        } else {
            if !cur.is_empty() {
                out.push(std::mem::take(&mut cur));
            }
            if "(),=*".contains(c) {
                out.push(c.to_string());
            }
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    out
}

fn is_keyword(t: &str) -> bool {
    KEYWORDS.contains(&t.to_ascii_uppercase().as_str())
}

/// Returns (checked references, problems) for one statement.
fn check_statement(sql: &str, schema: &Schema, file: &str, problems: &mut Vec<String>) -> usize {
    let toks = tokens(sql);
    // alias -> table, and the set of tables named by FROM / JOIN / INTO / UPDATE
    let mut aliases: HashMap<String, String> = HashMap::new();
    let mut tables: Vec<String> = Vec::new();
    for (i, t) in toks.iter().enumerate() {
        let upper = t.to_ascii_uppercase();
        if matches!(upper.as_str(), "FROM" | "JOIN" | "INTO" | "UPDATE")
            && let Some(table) = toks.get(i + 1).filter(|t| schema.contains_key(t.as_str()))
        {
            tables.push(table.clone());
            aliases.insert(table.clone(), table.clone());
            let mut j = i + 2;
            if toks.get(j).is_some_and(|t| t.eq_ignore_ascii_case("AS")) {
                j += 1;
            }
            if let Some(a) = toks.get(j)
                && !is_keyword(a)
                && !["(", ")", ",", "=", "*"].contains(&a.as_str())
                && !a.contains('.')
            {
                aliases.insert(a.clone(), table.clone());
            }
        }
    }
    tables.sort();
    tables.dedup();
    let mut checked = 0;
    let mut want = |table: &str, col: &str, problems: &mut Vec<String>| {
        if !WATCHED.contains(&table) {
            return;
        }
        checked += 1;
        if !schema.get(table).is_some_and(|c| c.contains(col)) {
            problems.push(format!(
                "{table}.{col} is read by Rust ({file}) but is not a column in backend/prisma/schema.prisma. A Prisma change \
                 removed or renamed it: Rust would answer 500 for GET /api/pppoe/areas and Nginx does NOT fall back to Node \
                 on a 500. Change the Rust SQL and this contract before the Prisma change is merged (docs/rust-migration/27)."
            ));
        }
    };
    // qualified references: alias.column
    for t in &toks {
        if let Some((q, col)) = t.split_once('.')
            && let Some(table) = aliases.get(q)
            && col != "*"
            && !col.is_empty()
        {
            want(&table.clone(), col, problems);
        }
    }
    // unqualified references, only when one table is named
    if tables.len() == 1 {
        let table = tables[0].clone();
        let mut after_as = false;
        for (i, t) in toks.iter().enumerate() {
            let skip = after_as;
            after_as = t.eq_ignore_ascii_case("AS");
            let next_is_call = toks.get(i + 1).is_some_and(|n| n == "(");
            if skip
                || t.contains('.')
                || next_is_call
                || is_keyword(t)
                || t == &table
                || aliases.contains_key(t)
                || !t.chars().next().is_some_and(|c| c.is_alphabetic())
                || ["(", ")", ",", "=", "*"].contains(&t.as_str())
            {
                continue;
            }
            // `SELECT 1`-style numbers are filtered above; `userCount` after AS is skipped via after_as
            want(&table, t, problems);
        }
    }
    checked
}

fn run(schema_text: &str, sources: &[(String, String)]) -> (usize, Vec<String>) {
    let schema = parse_schema(schema_text);
    let (mut checked, mut problems) = (0, Vec::new());
    for (file, src) in sources {
        for lit in literals(src) {
            if lit.contains("pppoe_areas") && lit.to_ascii_uppercase().contains("FROM")
                || lit.contains("pppoe_areas") && lit.to_ascii_uppercase().contains("INTO")
                || lit.contains("pppoe_areas") && lit.to_ascii_uppercase().contains("UPDATE")
            {
                let sql = lit.split_whitespace().collect::<Vec<_>>().join(" ");
                checked += check_statement(&sql, &schema, file, &mut problems);
            }
        }
    }
    (checked, problems)
}

fn domain_sources() -> Vec<(String, String)> {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let mut out = Vec::new();
    for entry in fs::read_dir(&dir).expect("read crates/domain/src") {
        let path = entry.expect("dir entry").path();
        if path.extension().is_some_and(|e| e == "rs") {
            let name = format!(
                "crates/domain/src/{}",
                path.file_name().unwrap().to_string_lossy()
            );
            out.push((name, fs::read_to_string(&path).expect("read source")));
        }
    }
    out
}

fn real_schema() -> String {
    let path = repo_file("backend/prisma/schema.prisma");
    fs::read_to_string(&path).unwrap_or_else(|e| {
        panic!(
            "cannot read {}: {e}. The contract test needs the repository checkout.",
            path.display()
        )
    })
}

#[test]
fn rust_area_sql_matches_the_prisma_schema() {
    let (checked, problems) = run(&real_schema(), &domain_sources());
    assert!(problems.is_empty(), "\n{}\n", problems.join("\n"));
    // not vacuous: the area list alone names seven columns of pppoe_areas and pppoe_users
    assert!(
        checked >= 20,
        "only {checked} column references were checked; the extractor stopped seeing the SQL"
    );
}

/// Edits one field line inside one model block (CRLF-safe): None removes it, Some(text) replaces it.
fn edit_field(schema: &str, model: &str, field: &str, replacement: Option<&str>) -> String {
    let mut in_model = false;
    let mut out: Vec<String> = Vec::new();
    for line in schema.lines() {
        let t = line.trim();
        if t.starts_with("model ") {
            in_model = t.split_whitespace().nth(1) == Some(model);
        }
        if in_model && t.split_whitespace().next() == Some(field) {
            if let Some(r) = replacement {
                out.push(r.to_string());
            }
            continue;
        }
        out.push(line.to_string());
    }
    out.join("\n")
}

#[test]
fn control_a_removed_column_is_caught() {
    let broken = edit_field(&real_schema(), "pppoeArea", "isActive", None);
    let (_, problems) = run(&broken, &domain_sources());
    assert!(
        problems
            .iter()
            .any(|p| p.starts_with("pppoe_areas.isActive ")),
        "removal of isActive was not caught: {problems:?}"
    );
}

#[test]
fn control_a_renamed_column_is_caught() {
    // the Rust SQL says pppoe_users.areaId
    let broken = edit_field(
        &real_schema(),
        "pppoeUser",
        "areaId",
        Some("  areaRef String?"),
    );
    let (_, problems) = run(&broken, &domain_sources());
    assert!(
        problems
            .iter()
            .any(|p| p.starts_with("pppoe_users.areaId ")),
        "renaming pppoe_users.areaId was not caught: {problems:?}"
    );
}

#[test]
fn control_the_unchanged_schema_passes() {
    let same = edit_field(&real_schema(), "pppoeArea", "no_such_field", None);
    let (_, problems) = run(&same, &domain_sources());
    assert!(problems.is_empty(), "{problems:?}");
}

#[test]
fn control_a_map_attribute_is_followed() {
    let schema = "model pppoeUser {\n  id String @id\n  areaId String? @map(\"area_id\")\n  @@map(\"pppoe_users\")\n}\nmodel pppoeArea {\n  id String @id\n  @@map(\"pppoe_areas\")\n}";
    let parsed = parse_schema(schema);
    assert!(parsed["pppoe_users"].contains("area_id") && !parsed["pppoe_users"].contains("areaId"));
}
