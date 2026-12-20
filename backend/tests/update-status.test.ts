/**
 * A web update killed mid-way must not leave the panel on "running" for ever.
 * Run with: npx tsx tests/update-status.test.ts
 */
import assert from 'node:assert/strict';
import { isUpdateStale, staleStatus, STALE_GRACE_SECONDS } from '../src/lib/update-status';

const running = { phase: 'running', step: 'Backend build' };

// dead process, status not written for a while: stale
assert.equal(isUpdateStale(running, STALE_GRACE_SECONDS + 1, false), true);
// dead process but status written a moment ago (script is just starting or just exited): not stale yet
assert.equal(isUpdateStale(running, 5, false), false);
// process alive: never stale, however old the status (a build takes minutes without writing)
assert.equal(isUpdateStale(running, 3600, true), false);
// cannot tell (no pgrep): never stale
assert.equal(isUpdateStale(running, 3600, null), false);
// age unknown: never stale
assert.equal(isUpdateStale(running, null, false), false);
// other phases and no status: never stale
for (const phase of ['idle', 'done', 'error']) assert.equal(isUpdateStale({ phase }, 9999, false), false);
assert.equal(isUpdateStale(null, 9999, false), false);

const dead = staleStatus(running, 1700000000);
assert.equal(dead.phase, 'error');
assert.equal(dead.step, 'Backend build');
assert.equal(dead.finishedAt, 1700000000);
assert.ok(dead.error.includes('Backend build') && dead.error.includes('memori'));
assert.equal(staleStatus({ phase: 'running' }, 1).step, 'tidak diketahui');

console.log('update-status.test.ts: semua lolos');
