// Notification read/delete and installer creation on both backends.
import { checkRowTimes, compareTables, finish, scenario, seed } from './write-diff.mjs';

const notices = (method, body, actor = 'super', extra = {}) => ({ method, path: '/api/notifications', actor, body, ...extra });
const installer = (body, actor = 'super', extra = {}) => ({ method: 'POST', path: '/api/pppoe/installers', actor, body, ...extra });

await scenario('notifikasi: akses', [
  notices('PUT', { markAll: true }, null),
  notices('PUT', { markAll: true }, 'reader_customers'),
  { method: 'DELETE', path: '/api/notifications?id=nt_1', actor: 'reader_customers' },
]);

// DELETE ?read=true (legacy, since #238) removes every notification already read. The data has one (nt_2); two more are
// added on both copies so the count is more than one. The unread ones must stay.
for (const n of [1, 2]) {
  await seed(`INSERT INTO notifications (id, type, title, message, isRead, createdAt) VALUES ('nt_read_${n}', 'payment_received', 'Dibaca ${n}', 'sudah dibaca', 1, '2026-03-0${n} 10:00:00.000')`);
}
await scenario('notifikasi: hapus yang sudah dibaca', [
  { method: 'DELETE', path: '/api/notifications?read=true', actor: null, note: 'tanpa login' },
  { method: 'DELETE', path: '/api/notifications?read=true', actor: 'reader_customers', note: 'tanpa izin' },
  { method: 'DELETE', path: '/api/notifications?read=TRUE', actor: 'super', note: 'bukan persis "true": jatuh ke id yang kosong' },
  { method: 'DELETE', path: '/api/notifications?read=true&ids=nt_1', actor: 'super', note: 'read didahulukan dari ids; 3 yang dibaca terhapus' },
  { method: 'DELETE', path: '/api/notifications?read=true', actor: 'super', note: 'sudah tidak ada yang dibaca: 0' },
  { method: 'DELETE', path: '/api/notifications?read=true&id=nt_1', actor: 'super', note: 'read didahulukan dari id' },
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
