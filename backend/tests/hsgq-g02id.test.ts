/**
 * HSGQ G02ID SNMP: runs the reader against a walk taken from a real OLT (names and serials
 * anonymised) and checks the numbers that were read off its web page and own counters.
 * Run with: npx tsx tests/hsgq-g02id.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as hsgq from '../src/lib/olt/vendors/hsgq';
import { defaultPonCount } from '../src/lib/olt/rack';

const walkData: Record<string, string> = {};
for (const line of fs.readFileSync(path.join(__dirname, 'fixtures/hsgq-g02id-snmp.txt'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^iso\.([\d.]+)\s*=\s*(?:[\w-]+:\s*)?(.*)$/);
  if (m) walkData['1.' + m[1]] = m[2].trim().replace(/"/g, '');
}
const walk = async (_config: unknown, oid: string) => {
  const results: Record<string, string> = {};
  for (const [key, value] of Object.entries(walkData)) if (key === oid || key.startsWith(oid + '.')) results[key] = value;
  return Object.keys(results).length > 0 ? { success: true, results } : { success: false, error: 'No parseable OIDs' };
};
const config = { host: '192.0.2.1', community: 'public' } as never;

async function main() {
  const onus = await hsgq.discoverONUsSNMP(config, null, undefined, walk as never);
  const online = onus.filter((o) => o.status === 'online');
  assert.equal(onus.length, 179, 'ONU terdaftar');
  assert.equal(online.length, 173, 'sama dengan penghitung online milik OLT (125 + 48)');
  assert.equal(onus.filter((o) => o.port === 1).length, 128, 'ONU di PON01');
  assert.equal(onus.filter((o) => o.port === 2).length, 51, 'ONU di PON02');
  assert.equal(onus[0].profile, 'hsgq-id-5', 'kolom status 5 yang cocok dengan penghitung OLT');

  const first = onus.find((o) => o.port === 1 && o.onuId === 1)!;
  assert.equal(first.rxPower, -23, 'RX -2300 = -23,00 dBm');
  assert.equal(first.txPower, 2.72);
  assert.equal(first.distance, 1435);
  assert.ok(online.every((o) => o.rxPower !== null && o.rxPower < 0), 'RX semua ONU online negatif');
  assert.ok(onus.filter((o) => o.status !== 'online').every((o) => o.rxPower === null), 'ONU offline tanpa RX');

  const temperature = await hsgq.getTemperature(config, walk as never);
  assert.equal(temperature, 40.59, 'suhu modul PON terpanas');

  assert.equal(defaultPonCount('hsgq', 'HSGQ-G02ID'), 2, 'G02ID punya 2 port PON');
  assert.equal(defaultPonCount('hsgq', 'HSGQ-E04'), 4);
  assert.equal(defaultPonCount('hsgq', 'HSGQ-G08'), 8);
  console.log('hsgq-g02id: semua pemeriksaan lulus');
}
main().catch((e) => { console.error(e); process.exit(1); });
