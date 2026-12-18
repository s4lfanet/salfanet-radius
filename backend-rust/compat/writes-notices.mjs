// Notification read/delete and installer creation on both backends.
import { checkRowTimes, compareTables, finish, scenario } from './write-diff.mjs';

const notices = (method, body, actor = 'super', extra = {}) => ({ method, path: '/api/notifications', actor, body, ...extra });
const installer = (body, actor = 'super', extra = {}) => ({ method: 'POST', path: '/api/pppoe/installers', actor, body, ...extra });

await scenario('notifikasi: akses', [
  notices('PUT', { markAll: true }, null),
  notices('PUT', { markAll: true }, 'reader_customers'),
  { method: 'DELETE', path: '/api/notifications?id=nt_1', actor: 'reader_customers' },
]);

await scenario('notifikasi: tandai dibaca', [
  notices('PUT', {}, 'super', { note: 'tanpa isi' }),
  notices('PUT', '{', 'super', { note: 'JSON rusak' }),
  notices('PUT', 'null', 'super', { note: 'null' }),
  notices('PUT', { notificationIds: 'nt_1' }, 'super', { note: 'bukan larik' }),
  notices('PUT', { notificationIds: [1] }, 'super', { note: 'isi larik angka' }),
  notices('PUT', { notificationIds: [] }, 'super', { note: 'larik kosong' }),
  notices('PUT', { notificationIds: ['nt_1', 'tidak-ada'] }),
  notices('PUT', { markAll: 0, notificationIds: ['nt_3'] }, 'super', { note: 'markAll palsu' }),
  notices('PUT', { markAll: 'ya' }, 'super', { note: 'markAll teks' }),
]);

await scenario('notifikasi: hapus', [
  { method: 'DELETE', path: '/api/notifications', actor: 'super', note: 'tanpa id' },
  { method: 'DELETE', path: '/api/notifications?ids=,', actor: 'super', note: 'daftar kosong' },
  { method: 'DELETE', path: '/api/notifications?id=tidak-ada', actor: 'super', note: 'id tidak ada' },
  { method: 'DELETE', path: '/api/notifications?ids=nt_2,tidak-ada,,', actor: 'super', note: 'sebagian ada' },
  { method: 'DELETE', path: '/api/notifications?id=nt_3', actor: 'super' },
  { method: 'DELETE', path: '/api/notifications?id=nt_3&ids=nt_1', actor: 'super', note: 'ids didahulukan' },
]);

await scenario('instalatur', [
  installer({ name: 'Tanpa login' }, null),
  installer({ name: 'Hanya baca' }, 'reader_customers'),
  installer('{', 'super', { note: 'JSON rusak' }),
  installer('null', 'super', { note: 'null' }),
  installer({}, 'super', { note: 'tanpa nama' }),
  installer({ name: 5 }, 'super', { note: 'nama angka' }),
  installer({ name: ' \t \n ' }, 'super', { note: 'hanya spasi' }),
  installer({ name: 'x'.repeat(101) }, 'super', { note: '101 karakter' }),
  installer({ name: 'x'.repeat(100) }, 'super', { note: '100 karakter' }),
  installer({ name: '😀'.repeat(60) }, 'super', { note: '60 emoji = 120 unit UTF-16' }),
  installer({ name: '😀'.repeat(40) }, 'super', { note: '40 emoji = 80 unit' }),
  installer({ name: '  Tim \t Lapangan B  ' }, 'super', { note: 'spasi Unicode', save: { tim: 'installer.id' } }),
  installer({ name: 'tim lapangan b' }, 'super', { note: 'sama, beda huruf' }),
  installer({ name: 'Budi' }, 'super', { note: 'nonaktif dari data awal' }),
  installer({ name: 'Nonaktif Baru', isActive: false }, 'super', { save: { off: 'installer.id' } }),
  installer({ name: 'Nonaktif Baru' }, 'super', { note: 'nonaktif yang baru dibuat' }),
  installer({ name: 'Aktif Lagi', isActive: 'false' }, 'super', { note: 'isActive bukan false' }),
  installer({ name: 'Nel\u0085Tengah' }, 'super', { note: 'U+0085 bukan spasi di JavaScript' }),
  installer({ name: '﻿BOM﻿' }, 'super', { note: 'BOM dianggap spasi' }),
]);

await compareTables(['notifications', 'installers', 'activity_logs']);
await checkRowTimes('installers');
await checkRowTimes('activity_logs');
await finish();
