# Parity fitur: Web Teknisi vs APK Teknisi

Basis: branch `feature/technician-apk-full-audit-fix-redesign`. Dibandingkan dari kode: halaman `frontend/src/app/technician/(portal)/*` dan layar `mobile/technician_app/lib/features/*`.

| Fitur | Web | APK | Endpoint | Status APK | Catatan |
|---|---|---|---|---|---|
| Login | `technician/login` | `auth/login_screen.dart` | `POST /api/technician/auth/login` | Lengkap | APK punya pengaturan server. |
| Dashboard | `dashboard` | `home/home_screen.dart` | `GET /api/technician/tickets`, `/monitor`, `/api/attendance/me` | Lengkap | APK juga menampilkan status absensi dan pelacakan (web tidak). |
| Absensi, shift, istirahat | tidak ada | `attendance/attendance_screen.dart` | `/api/attendance/me[/check-in\|/check-out]`, `/api/tracking/break` | Hanya APK | Web Teknisi tidak punya absensi; APK menjadi satu-satunya klien. |
| Riwayat absensi | tidak ada | `history/history_screen.dart` | `GET /api/attendance/me` | Hanya APK | |
| Persetujuan pelacakan | tidak ada | `attendance`, `account` | `POST /api/tracking/consent`, `GET /api/tracking/status`, `POST /api/tracking/ping` | Hanya APK | |
| Kasbon | tidak ada | `advance/advance_screen.dart` | `/api/cash-advance/me` | Hanya APK | |
| Tiket | `tickets` | `tickets/tickets_screen.dart` | `GET/PATCH /api/technician/tickets`, `POST /api/technician/upload` | Lengkap | Ambil, ubah status (Dikerjakan, Menunggu pelanggan, Selesai, Ditutup), balasan dengan foto. Area tiket kini tampil di daftar APK. |
| Pelanggan | `customers` | `customers/customers_screen.dart` | `GET /api/technician/customers`, `PUT .../[id]/location` | Lengkap | |
| Registrasi pelanggan | `register` | `register/register_screen.dart` | `GET /api/technician/form-data`, `POST /api/technician/customers/create`, `POST /api/technician/upload` | Lengkap | Pelanggan dari teknisi menunggu persetujuan admin: biaya pemasangan dan tagihan awal ditetapkan admin. |
| Monitor | `monitor` | `network/network_screen.dart` | `GET /api/technician/monitor` | Lengkap | |
| Online | `online` | `network` tab Online | Web `GET /api/technician/sessions` (paginasi, filter router/sumber); APK `GET /api/technician/monitor` (sessions) | Sebagian | Data sama (snapshot sesi), APK tanpa filter router/sumber. |
| Offline | `offline` | `network` tab Offline | `GET /api/technician/offline` | Lengkap | |
| Isolir | `isolated` | `network` tab Isolir | `GET /api/technician/isolated` | Lengkap | |
| GenieACS | `genieacs` | `genieacs/genieacs_screen.dart` | `GET /api/technician/genieacs/devices`, `GET/POST .../devices/[id]` (reboot, setWifi) | Lengkap | ID perangkat di-encode (`Uri.encodeComponent`). |
| Tugas cabut ONT | `ont-tasks` | `ont/ont_screen.dart` | `GET/PATCH /api/technician/ont-removal-tasks[/id]` | Lengkap | |
| Notifikasi | tidak ada halaman | `notifications/notifications_screen.dart` | `GET /api/technician/notifications` | Hanya APK | |
| Profil | `profile` | `profile/profile_screen.dart` | `GET/PUT /api/technician/profile` | Lengkap | |
| Logout | ya | `account/account_screen.dart` | `POST /api/technician/auth/logout` | Lengkap | Pelacakan dihentikan dan antrean titik dihapus. |

Kesimpulan: tidak ada fitur Web Teknisi yang hilang di APK. Satu sebagian: filter router/sumber di daftar Online.
