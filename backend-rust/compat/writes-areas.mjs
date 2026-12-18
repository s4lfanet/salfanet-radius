// Create, change and delete areas on both backends and compare the outcome.
import { checkRowTimes, compareTables, finish, scenario } from './write-diff.mjs';

const json = (method, body, actor = 'super', extra = {}) => ({ method, path: '/api/pppoe/areas', actor, body, ...extra });

await scenario('akses', [
  json('POST', { name: 'Tanpa login' }, null),
  json('POST', { name: 'Hanya baca' }, 'reader_customers'),
  json('PUT', { id: 'x', name: 'y' }, 'viewer'),
  { method: 'DELETE', path: '/api/pppoe/areas?id=area_b', actor: 'reader_customers' },
]);

await scenario('buat', [
  json('POST', {}, 'super', { note: 'tanpa nama' }),
  json('POST', { name: '' }, 'super', { note: 'nama kosong' }),
  json('POST', '{', 'super', { note: 'JSON rusak' }),
  json('POST', 'null', 'super', { note: 'null' }),
  json('POST', '[1]', 'super', { note: 'larik' }),
  json('POST', { name: 5 }, 'super', { note: 'nama angka' }),
  json('POST', { name: 'Gamma', description: 5 }, 'super', { note: 'deskripsi angka' }),
  json('POST', { name: 'Alpha' }, 'super', { save: { alpha: 'area.id' } }),
  json('POST', { name: 'Alpha' }, 'super', { note: 'sama persis' }),
  json('POST', { name: 'ALPHA' }, 'super', { note: 'beda huruf besar' }),
  json('POST', { name: 'Beringin' }, 'super', { note: 'dari data awal' }),
  json('POST', { name: 'Beta', description: 'baris 1\nbaris 2 ✓', isActive: false }, 'super', { save: { beta: 'area.id' } }),
  json('POST', { name: '  Spasi  ', description: '', isActive: 'false' }, 'super', { save: { spasi: 'area.id' } }),
  json('POST', { name: 'Émile “kutip” \\ garis' }, 'super', { save: { emile: 'area.id' } }),
]);

await scenario('ubah', [
  json('PUT', {}, 'super', { note: 'tanpa id' }),
  json('PUT', { id: 'tidak-ada' }, 'super', { note: 'tanpa nama' }),
  json('PUT', { id: 'tidak-ada', name: 'X' }, 'super', { note: 'id tidak ada' }),
  json('PUT', { id: '{{alpha}}', name: 'Beta' }, 'super', { note: 'nama milik area lain' }),
  json('PUT', { id: '{{alpha}}', name: 'alpha' }, 'super', { note: 'huruf besar-kecil dirinya sendiri' }),
  json('PUT', { id: '{{alpha}}', name: 'Alpha' }, 'super', { note: 'nama sama' }),
  json('PUT', { id: '{{alpha}}', name: 'Alpha Baru', description: 'deskripsi', isActive: true }),
  json('PUT', { id: '{{alpha}}', name: 'Alpha Baru' }, 'super', { note: 'deskripsi dihapus, aktif lagi' }),
  json('PUT', { id: '{{beta}}', name: 'Beta', isActive: false }),
  json('PUT', { id: { x: 1 }, name: 'X' }, 'super', { note: 'id bukan teks' }),
]);

await scenario('hapus', [
  { method: 'DELETE', path: '/api/pppoe/areas', actor: 'super', note: 'tanpa id' },
  { method: 'DELETE', path: '/api/pppoe/areas?id=tidak-ada', actor: 'super' },
  { method: 'DELETE', path: '/api/pppoe/areas?id=area_b', actor: 'super', note: 'masih punya pelanggan' },
  { method: 'DELETE', path: '/api/pppoe/areas?id={{beta}}', actor: 'super' },
  { method: 'DELETE', path: '/api/pppoe/areas?id={{beta}}', actor: 'super', note: 'sudah terhapus' },
  { method: 'DELETE', path: '/api/pppoe/areas?id={{emile}}', actor: 'super' },
]);

await compareTables(['pppoe_areas', 'activity_logs']);
await checkRowTimes('activity_logs');
await checkRowTimes('pppoe_areas');
await finish();
