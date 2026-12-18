// Copies the database named in the fixtures to a second one, structure and
// data, so the legacy backend and the Rust API can each write to their own
// identical copy. Writes the copy's name into the fixtures as `rustDatabase`.
//
//   DATABASE_URL=mysql://user:pass@127.0.0.1:3307/any COMPAT_FIXTURES=path.json node clone.mjs
//
// Needs mariadb-dump and mariadb; set MARIADB_BIN to their folder if they are
// not on the PATH. Creates a new database, deletes nothing.

import './guard.mjs';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const { DATABASE_URL, COMPAT_FIXTURES } = process.env;
if (!DATABASE_URL || !COMPAT_FIXTURES) throw new Error('DATABASE_URL and COMPAT_FIXTURES are required');
const url = new URL(DATABASE_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('Refusing to run against a database that is not on this machine');

const fixtures = JSON.parse(readFileSync(COMPAT_FIXTURES, 'utf8'));
const bin = process.env.MARIADB_BIN || '';
// COMPAT_RUST_DATABASE names the copy (staging: rs_rust); it may exist but must be empty.
const copy = process.env.COMPAT_RUST_DATABASE || `${fixtures.database}_rust`;
if (!/^[A-Za-z0-9_]+$/.test(copy)) throw new Error('COMPAT_RUST_DATABASE may only contain letters, digits and underscores');
const clientName = process.env.MARIADB_CLIENT || 'mariadb.exe';
const dumpName = process.env.MARIADB_DUMP || 'mariadb-dump.exe';
const connection = ['-h', url.hostname, '-P', url.port || '3306', '-u', decodeURIComponent(url.username)];
const env = { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) };
const run = (program, args, input) => {
  const result = spawnSync(bin ? path.join(bin, program) : program, args, { env, input, maxBuffer: 1 << 30 });
  if (result.status !== 0) throw new Error(`${program} failed: ${result.stderr?.toString().slice(0, 500)}`);
  return result.stdout;
};

run(clientName, [...connection, '-e', `CREATE DATABASE IF NOT EXISTS \`${copy}\``]);
const existing = Number(run(clientName, [...connection, '-N', '-e', `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '${copy}'`]).toString().trim());
if (existing !== 0) throw new Error(`${copy} already has ${existing} tables; refusing to load into it`);
const dump = run(dumpName, [...connection, '--single-transaction', '--routines', '--triggers', fixtures.database]);
run(clientName, [...connection, copy], dump);

fixtures.rustDatabase = copy;
writeFileSync(COMPAT_FIXTURES, JSON.stringify(fixtures));
console.log(`${fixtures.database} copied to ${copy}`);
