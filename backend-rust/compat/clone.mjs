// Copies the database named in the fixtures to a second one, structure and
// data, so the legacy backend and the Rust API can each write to their own
// identical copy. Writes the copy's name into the fixtures as `rustDatabase`.
//
//   DATABASE_URL=mysql://user:pass@127.0.0.1:3307/any COMPAT_FIXTURES=path.json node clone.mjs
//
// Needs mariadb-dump and mariadb; set MARIADB_BIN to their folder if they are
// not in the default location. Creates a new database, deletes nothing.

import './guard.mjs';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const { DATABASE_URL, COMPAT_FIXTURES } = process.env;
if (!DATABASE_URL || !COMPAT_FIXTURES) throw new Error('DATABASE_URL and COMPAT_FIXTURES are required');
const url = new URL(DATABASE_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('Refusing to run against a database that is not on this machine');

const fixtures = JSON.parse(readFileSync(COMPAT_FIXTURES, 'utf8'));
const bin = process.env.MARIADB_BIN || 'E:/salfanet-dev/mariadb-10.11.20-winx64/bin';
const copy = `${fixtures.database}_rust`;
const connection = ['-h', url.hostname, '-P', url.port || '3306', '-u', decodeURIComponent(url.username)];
const env = { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) };
const run = (program, args, input) => {
  const result = spawnSync(path.join(bin, program), args, { env, input, maxBuffer: 1 << 30 });
  if (result.status !== 0) throw new Error(`${program} failed: ${result.stderr?.toString().slice(0, 500)}`);
  return result.stdout;
};

run('mariadb.exe', [...connection, '-e', `CREATE DATABASE \`${copy}\``]);
const dump = run('mariadb-dump.exe', [...connection, '--single-transaction', '--routines', '--triggers', fixtures.database]);
run('mariadb.exe', [...connection, copy], dump);

fixtures.rustDatabase = copy;
writeFileSync(COMPAT_FIXTURES, JSON.stringify(fixtures));
console.log(`${fixtures.database} copied to ${copy}`);
