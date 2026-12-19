/**
 * Helpers of POST /api/settings/timezone: no password in error text, MySQL privilege error recognised, ecosystem lookup.
 * Run with: npx tsx tests/timezone-apply.test.ts
 */
import assert from 'node:assert/strict';
import { execErrorMessage, findEcosystemPath, isFileMissing, isMysqlPrivilegeError } from '../src/lib/timezone-apply';

// 1. The message of a failed `mysql -u... -pSECRET` must not carry the command line or the password.
const err: any = new Error("Command failed: mysql -uroot -pS3cr3t! -e SET GLOBAL time_zone = '+07:00';\nERROR 1227 (42000) at line 1: Access denied; you need (at least one of) the SUPER or SYSTEM_VARIABLES_ADMIN privilege(s) for this operation");
err.stderr = "mysql: [Warning] Using a password on the command line interface can be insecure.\nERROR 1227 (42000) at line 1: Access denied; you need (at least one of) the SUPER or SYSTEM_VARIABLES_ADMIN privilege(s) for this operation\n";
const m1 = execErrorMessage(err);
assert.ok(!m1.includes('S3cr3t'), m1);
assert.ok(m1.startsWith('ERROR 1227'), m1);
assert.ok(isMysqlPrivilegeError(m1));

// 2. Without stderr: the command line (and -p argument) is stripped.
const err2: any = new Error("Command failed: mysql -uroot -pS3cr3t! -e x\nsomething broke");
const m2 = execErrorMessage(err2);
assert.ok(!m2.includes('S3cr3t') && !m2.includes('mysql -u'), m2);
assert.equal(m2, 'something broke');
const err3: any = new Error('Command failed: mysql -uroot -pS3cr3t! -e x');
assert.ok(!execErrorMessage(err3).includes('S3cr3t'));
assert.equal(execErrorMessage('plain'), 'plain');

// 3. Other errors are not "privilege".
assert.equal(isMysqlPrivilegeError('ERROR 2002 (HY000): Can\'t connect to local MySQL server'), false);
assert.equal(isMysqlPrivilegeError('ERROR 1045 (28000): Access denied for user'), false);

// 4. ecosystem lookup: APP_DIR first, then up from cwd, legacy production/ last, otherwise null.
const files = new Set(['/srv/app/ecosystem.config.js', '/w/a/b/ecosystem.config.js']);
const ex = (p: string) => files.has(p);
assert.equal(findEcosystemPath({ APP_DIR: '/srv/app' } as any, '/w/a/b/c', ex), '/srv/app/ecosystem.config.js');
assert.equal(findEcosystemPath({} as any, '/w/a/b/c', ex), '/w/a/b/ecosystem.config.js');
assert.equal(findEcosystemPath({} as any, '/nowhere/x', ex), null);
files.add('/legacy/production/ecosystem.config.js');
assert.equal(findEcosystemPath({} as any, '/legacy', ex), '/legacy/production/ecosystem.config.js');

// 5. ENOENT detection.
assert.equal(isFileMissing({ code: 'ENOENT' }), true);
assert.equal(isFileMissing({ code: 'EACCES' }), false);
assert.equal(isFileMissing(null), false);

console.log('timezone-apply.test.ts: semua lolos');
