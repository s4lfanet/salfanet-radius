// Negative control for the notification comparer. The Rust side is sent a different request on purpose, so its message
// differs from the legacy one; the comparer must report that, and must pass again when both get the same request.
//
//   DATABASE_URL=… COMPAT_FIXTURES=path.json node notices-negative.mjs

import { failureCount, finish, forgive, scenario, seed } from './write-diff.mjs';

let missed = 0;
const control = async (label, steps, expectDifferences) => {
  const before = failureCount();
  await scenario(label, steps);
  const found = failureCount() - before;
  forgive(found);
  const right = expectDifferences ? found === steps.length : found === 0;
  if (!right) { missed++; console.log(`WRONG ${label}: ${found} difference(s), expected ${expectDifferences ? steps.length : 0}`); }
  else console.log(`${expectDifferences ? 'caught' : 'clean '} ${label} (${found} difference(s))`);
};

// The first control needs something to delete: a fresh pair has no read notification (writes-notices used to leave one
// behind), and with nothing to delete both requests would answer alike and the control would prove nothing.
for (const n of [1, 2]) {
  await seed(`INSERT INTO notifications (id, type, title, message, isRead, createdAt) VALUES ('nn_read_${n}', 'payment_received', 'Dibaca ${n}', 'sudah dibaca', 1, '2026-03-0${n} 10:00:00.000')`);
}
// Two valid but different requests: the messages differ ("0 notifikasi dihapus" against "Notifikasi dihapus"-style texts).
await control('control: another request on the Rust side', [
  { method: 'DELETE', path: '/api/notifications?read=true', rustPath: '/api/notifications?ids=nt_none', actor: 'super' },
  { method: 'DELETE', path: '/api/notifications?ids=,', rustPath: '/api/notifications?read=true', actor: 'super' },
], true);
// The same requests on both sides: nothing may be reported.
await control('control: the same request on both sides', [
  { method: 'DELETE', path: '/api/notifications?read=true', actor: 'super' },
  { method: 'DELETE', path: '/api/notifications', actor: 'super' },
], false);

console.log(missed ? `${missed} control(s) did not behave` : 'negative control: every difference was caught and every clean pair passed');
forgive(-missed);
await finish();
