/** Run with: npx tsx tests/acs-tasks.test.ts */
import assert from 'node:assert/strict';
import { acsErrorMessage, devicesListUrl, setAcsParameters, skippedNote, wifiPasswordGroup, type AcsParamGroup } from '../src/lib/genieacs/acs-tasks';

const B = 'InternetGatewayDevice.LANDevice.1.WLANConfiguration.1';
const creds = (provider: 'genieacs' | 'native') => ({ host: 'http://acs/nbi', username: 'u', password: 'p', provider });

/** Tiruan aturan Native ACS: hanya jalur yang ada yang diterima, satu ditolak = semua ditolak. */
function acs(known: string[], sent: string[][] = []) {
  return async (_url: string, init: { body?: string }) => {
    const paths: string[] = JSON.parse(init.body!).parameterValues.map((v: string[]) => v[0]);
    sent.push(paths);
    const bad = paths.find((p) => !known.includes(p));
    const body = bad ? { success: false, message: `parameter tidak boleh diubah lewat Native ACS: ${bad.slice(0, 120)}` } : { _id: '7' };
    return { ok: !bad, status: bad ? 400 : 202, text: async () => JSON.stringify(body) };
  };
}
const ssid: AcsParamGroup = { label: 'Nama WiFi', required: true, params: [[`${B}.SSID`, 'Rumah', 'xsd:string']] };

async function main() {
  for (const key of ['KeyPassphrase', 'PreSharedKey.1.KeyPassphrase', 'PreSharedKey.1.PreSharedKey']) {
    const sent: string[][] = [];
    const r = await setAcsParameters(creds('native'), 'd', [ssid, wifiPasswordGroup(B, 'rahasia-uji')], { fetchImpl: acs([`${B}.SSID`, `${B}.${key}`], sent) });
    assert.equal(r.ok, true, r.error);
    assert.equal(r.executed, false);
    assert.equal(r.taskId, '7');
    assert.deepEqual(sent.at(-1), [`${B}.SSID`, `${B}.${key}`]);
  }

  // Kata sandi tidak bisa diubah: gagal, bukan "berhasil" dengan nama saja.
  const none = await setAcsParameters(creds('native'), 'd', [ssid, wifiPasswordGroup(B, 'rahasia-uji')], { fetchImpl: acs([`${B}.SSID`]) });
  assert.equal(none.ok, false);
  assert.match(none.error!, /Kata sandi WiFi tidak bisa diubah/);

  // Kelompok pilihan dilaporkan; yang silent tidak.
  const opt = await setAcsParameters(creds('native'), 'd', [
    ssid,
    { label: 'NAT', params: [['x.NATEnabled', true, 'xsd:boolean']] },
    { label: 'Diam', silent: true, params: [['x.Enable', true, 'xsd:boolean']] },
  ], { fetchImpl: acs([`${B}.SSID`]) });
  assert.deepEqual(opt.skipped, ['NAT']);
  assert.match(skippedNote(opt), /NAT/);

  // Tidak ada yang bisa diubah sama sekali.
  const empty = await setAcsParameters(creds('native'), 'd', [{ label: 'NAT', params: [['x.NATEnabled', true, 'xsd:boolean']] }], { fetchImpl: acs([]) });
  assert.equal(empty.ok, false);

  // Nilai di luar pilihan pada kelompok pilihan dibuang; pada kelompok wajib menjadi galat.
  const val = await setAcsParameters(creds('native'), 'd', [ssid, { label: 'Enkripsi', silent: true, params: [[`${B}.WPAEncryptionModes`, 'None', 'xsd:string']] }], {
    fetchImpl: async (_u, i) => {
      const bad = i.body!.includes('WPAEncryptionModes');
      return { ok: !bad, status: bad ? 400 : 202, text: async () => (bad ? '{"message":"WPAEncryptionModes: pilih salah satu dari A"}' : '{}') };
    },
  });
  assert.equal(val.ok, true);
  const invalid = await setAcsParameters(creds('native'), 'd', [ssid], { fetchImpl: async () => ({ ok: false, status: 400, text: async () => '{"message":"SSID: 1–32 karakter"}' }) });
  assert.match(invalid.error!, /SSID: 1/);

  // GenieACS asli: satu kali kirim, daftar apa adanya, 200 = sudah dijalankan.
  const sent: string[] = [];
  const genie = await setAcsParameters(creds('genieacs'), 'd e', [ssid, wifiPasswordGroup(B, 'rahasia-uji')], {
    fetchImpl: async (u, i) => { sent.push(u, i.body!); return { ok: true, status: 200, text: async () => '{"_id":"a"}' }; },
  });
  assert.equal(genie.executed, true);
  assert.equal(sent.length, 2);
  assert.match(sent[0], /\/devices\/d%20e\/tasks\?timeout=10000&connection_request$/);
  assert.equal(JSON.parse(sent[1]).parameterValues.length, 3);

  assert.equal(devicesListUrl(creds('native')), 'http://acs/nbi/devices?limit=5000');
  assert.equal(devicesListUrl(creds('genieacs')), 'http://acs/nbi/devices');
  assert.equal(acsErrorMessage(501, '{"message":"tidak didukung"}'), 'tidak didukung (ACS 501)');
  assert.equal(acsErrorMessage(502, '<html>x</html>'), 'ACS menjawab 502');
  console.log('acs-tasks: ok');
}
main().catch((e) => { console.error(e); process.exit(1); });
