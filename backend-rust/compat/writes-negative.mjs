// Negative control for the table comparer. Run it on the pair that
// writes-areas.mjs has just worked on: the comparer must pass on the untouched
// pair, report each deliberate tampering with the Rust copy, and pass again once
// the tampering is undone. A comparer that never fails proves nothing.
//
//   DATABASE_URL=… COMPAT_FIXTURES=path.json node writes-negative.mjs

import { compareTables, failureCount, finish, forgive, tamper } from './write-diff.mjs';

const TABLE = 'pppoe_areas';
let missed = 0;

const expectClean = async (label) => {
  const before = failureCount();
  await compareTables([TABLE]);
  if (failureCount() !== before) { missed++; console.log(`WRONG ${label}: the comparer failed on a clean pair`); forgive(failureCount() - before); }
};

const expectCaught = async (label, apply, undo) => {
  await apply();
  const before = failureCount();
  await compareTables([TABLE]);
  const caught = failureCount() - before;
  forgive(caught);
  if (caught === 0) { missed++; console.log(`WRONG ${label}: tampering not noticed`); } else console.log(`caught ${label} (${caught} difference(s) reported)`);
  await undo();
  await expectClean(`${label}, after undo`);
};

await expectClean('untouched pair');

// 1. updatedAt of the newest row an hour off (a time zone slip).
const newest = 'SELECT id FROM pppoe_areas ORDER BY createdAt DESC, id DESC LIMIT 1';
await expectCaught(
  'updatedAt an hour away',
  () => tamper(`UPDATE ${TABLE} SET updatedAt = updatedAt + INTERVAL 1 HOUR WHERE id = (SELECT id FROM (${newest}) x)`),
  () => tamper(`UPDATE ${TABLE} SET updatedAt = updatedAt - INTERVAL 1 HOUR WHERE id = (SELECT id FROM (${newest}) x)`),
);

// 2. the two newest rows swap their createdAt: same rows, same content, close in
//    time, but a different order.
const swap = () => tamper(
  `UPDATE ${TABLE} a JOIN ${TABLE} b ON a.id <> b.id SET a.createdAt = b.createdAt, b.createdAt = a.createdAt
   WHERE a.id = (SELECT id FROM (SELECT id FROM ${TABLE} ORDER BY createdAt DESC, id DESC LIMIT 1) x)
     AND b.id = (SELECT id FROM (SELECT id FROM ${TABLE} ORDER BY createdAt DESC, id DESC LIMIT 1 OFFSET 1) y)`,
);
await expectCaught('two rows in the other order', swap, swap);

// 3. one value changed (a flag flipped; flipping it again undoes it).
const flip = () => tamper(`UPDATE ${TABLE} SET isActive = 1 - isActive WHERE id = (SELECT id FROM (${newest}) x)`);
await expectCaught('a changed column', flip, flip);

// 4. a row only in the Rust copy.
await expectCaught(
  'an extra row',
  () => tamper(`INSERT INTO ${TABLE} (id, name, isActive, createdAt, updatedAt) VALUES ('negative-control', 'Kontrol negatif', 1, NOW(3), NOW(3))`),
  () => tamper(`DELETE FROM ${TABLE} WHERE id = 'negative-control'`),
);

console.log(missed ? `${missed} control(s) did not behave` : 'negative control: every tampering was caught and every clean pair passed');
forgive(-missed);
await finish();
