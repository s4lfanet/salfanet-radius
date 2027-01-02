/**
 * In-app guides for the admin panel, in one place.
 *
 * The Panduan button in the top bar shows the guide for the page that is
 * open; /admin/panduan lists the setup order and every guide. A guide
 * matches its path and everything below it (/admin/pppoe/users also covers
 * a customer's detail page); the longest matching path wins.
 */

export interface GuideLink {
  label: string;
  href: string;
}

export interface PageGuide {
  path: string;
  title: string;
  /** Sidebar group the page sits in, used to group the guide hub. */
  section: string;
  /** What the page is for, in a sentence or two. */
  summary: string;
  /** How to use it, in order. */
  steps: string[];
  /** Things that commonly go wrong or are easy to miss. */
  notes?: string[];
  related?: GuideLink[];
}

export interface SetupStep {
  title: string;
  detail: string;
  links: GuideLink[];
}

/** First-time setup, in the order the parts depend on each other. */
export const SETUP_STEPS: SetupStep[] = [
  {
    title: 'Login pertama dan ganti password',
    detail:
      'Buka alamat panel di browser, misalnya http://IP-SERVER/admin/login. Akun bawaan instalasi baru adalah username superadmin dengan password admin123. Segera ganti password itu: buka Admin & Role, edit akun superadmin, isi password baru lalu simpan. Selama masih memakai password bawaan, siapa pun yang tahu alamat panel bisa masuk.',
    links: [{ label: 'Admin & Role', href: '/admin/management' }],
  },
  {
    title: 'Pastikan instalasi sehat',
    detail:
      'Buka Update Sistem untuk melihat versi yang terpasang, dan Cron Jobs untuk memastikan jadwal otomatis berjalan. Pop-up Update tersedia muncul untuk Super Admin bila ada versi baru di GitHub. Cadangkan database sebelum memperbarui.',
    links: [
      { label: 'Update Sistem', href: '/admin/system' },
      { label: 'Cron Jobs', href: '/admin/settings/cron' },
    ],
  },
  {
    title: 'Isi data perusahaan',
    detail:
      'Nama, logo, telepon, Base URL (alamat panel yang dipakai di link bayar dan pesan), zona waktu, dan berapa hari sebelum jatuh tempo tagihan dibuat. Base URL yang salah membuat link pembayaran di WhatsApp tidak bisa dibuka pelanggan.',
    links: [{ label: 'Perusahaan', href: '/admin/settings/company' }],
  },
  {
    title: 'Sambungkan router MikroTik (NAS)',
    detail:
      'Aktifkan API di MikroTik (/ip service enable api, port 8728). Bila server dan router tidak bisa saling ping, buat VPN dulu. Lalu klik Tambah Router, klik Test Koneksi, simpan, klik ikon sinyal (Setup RADIUS Client), dan tempel script-nya di terminal MikroTik. Tanpa langkah ini pelanggan tidak bisa login PPPoE atau hotspot.',
    links: [
      { label: 'VPN Server', href: '/admin/network/vpn-server' },
      { label: 'VPN Client', href: '/admin/network/vpn-client' },
      { label: 'Router / NAS', href: '/admin/network/routers' },
    ],
  },
  {
    title: 'Aktifkan PPPoE server di MikroTik',
    detail:
      'Script RADIUS tidak membuat PPPoE server. Buat sendiri di port yang mengarah ke pelanggan, misalnya: /interface pppoe-server server add service-name=internet interface=ether2 default-profile=salfanetradius disabled=no. Ganti ether2 dengan interface Anda. Pastikan juga ada NAT masquerade untuk rentang IP pelanggan ke arah internet.',
    links: [{ label: 'Router / NAS', href: '/admin/network/routers' }],
  },
  {
    title: 'Pastikan FreeRADIUS menjawab',
    detail:
      'Status harus Berjalan. Setelah ada pelanggan, uji login satu username di RadTest. Bila router ditolak, lihat Log Langsung: pesan "unknown client" berarti IP router belum cocok dengan yang terdaftar.',
    links: [
      { label: 'Status & Uptime FreeRADIUS', href: '/admin/freeradius/status' },
      { label: 'RadTest', href: '/admin/freeradius/radtest' },
    ],
  },
  {
    title: 'Buat area dan paket layanan',
    detail:
      'Area mengelompokkan pelanggan (dipakai juga untuk kolektor). Paket Layanan berisi harga, kecepatan, dan masa berlaku; setiap paket menjadi group di RADIUS.',
    links: [
      { label: 'Kelola Area', href: '/admin/pppoe/areas' },
      { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
    ],
  },
  {
    title: 'Tentukan IP pelanggan (Sync paket ke MikroTik)',
    detail:
      'Pelanggan mendapat IP dari IP pool di MikroTik. Di Paket Layanan, klik ikon WiFi (Sync ke MikroTik) pada tiap paket, pilih router, lalu isi Nama Pool (contoh pppoe-pool), IP Range Pool (contoh 10.10.20.2-10.10.20.254), dan IP Lokal PPP (contoh 10.10.20.1). Pool dan PPP profile dibuat otomatis di router. Halaman IP Pool tidak wajib diisi.',
    links: [
      { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
      { label: 'IP Pool', href: '/admin/ippool' },
    ],
  },
  {
    title: 'Masukkan pelanggan',
    detail:
      'Tambah satu per satu atau import. Pilih Postpaid bila tagihan jatuh tempo pada tanggal tetap tiap bulan, Prepaid bila masa aktif mengikuti tanggal bayar.',
    links: [{ label: 'Data Pelanggan', href: '/admin/pppoe/users' }],
  },
  {
    title: 'Atur isolir',
    detail:
      'Aktifkan auto isolir, tentukan masa tenggang, IP pool isolir (contoh 192.168.200.0/24, harus berbeda dari IP pelanggan aktif), dan IP server. Lalu salin script di halaman Setup MikroTik ke router, agar pelanggan yang menunggak diarahkan ke halaman bayar.',
    links: [
      { label: 'Pengaturan Isolasi', href: '/admin/settings/isolation' },
      { label: 'Setup MikroTik', href: '/admin/settings/isolation/mikrotik' },
    ],
  },
  {
    title: 'Siapkan cara bayar',
    detail:
      'Aktifkan payment gateway (Midtrans, Xendit, Duitku, Tripay) atau QRIS Mandiri dari rekening sendiri, dan isi rekening bank untuk transfer manual.',
    links: [
      { label: 'Payment Gateway', href: '/admin/payment-gateway' },
      { label: 'Rekening Bank', href: '/admin/payment/bank-accounts' },
    ],
  },
  {
    title: 'Hubungkan WhatsApp dan jadwal pengingat',
    detail:
      'Tambah penyedia WhatsApp, periksa isi template, lalu atur hari dan jam pengingat tagihan. Email bisa diaktifkan sebagai saluran tambahan.',
    links: [
      { label: 'WhatsApp', href: '/admin/settings/whatsapp' },
      { label: 'Email', href: '/admin/settings/email' },
    ],
  },
  {
    title: 'Hotspot dan agen (bila dipakai)',
    detail: 'Siapkan hotspot dan user profile bernama salfanetradius di MikroTik, buat Paket Hotspot dan template cetak, lalu generate voucher. Agen bisa menjual voucher dari saldonya sendiri.',
    links: [
      { label: 'Paket Hotspot', href: '/admin/hotspot/profile' },
      { label: 'Voucher', href: '/admin/hotspot/voucher' },
      { label: 'Agen', href: '/admin/hotspot/agent' },
    ],
  },
  {
    title: 'Tambahkan tim',
    detail:
      'Staf kantor di Admin & Role, teknisi di Kelola Teknisi, kolektor di Kelola Kolektor. Setiap halaman itu menampilkan alamat login portalnya untuk dibagikan.',
    links: [
      { label: 'Admin & Role', href: '/admin/management' },
      { label: 'Kelola Teknisi', href: '/admin/technicians' },
      { label: 'Kelola Kolektor', href: '/admin/collectors' },
    ],
  },
  {
    title: 'Amankan data',
    detail:
      'Aktifkan backup otomatis ke Telegram, buat satu backup database dan backup config FreeRADIUS, lalu aktifkan 2FA untuk akun admin.',
    links: [
      { label: 'Telegram Auto-Backup', href: '/admin/settings/telegram' },
      { label: 'Database', href: '/admin/settings/database' },
      { label: 'Backup FreeRADIUS', href: '/admin/freeradius/backup' },
      { label: 'Keamanan (2FA)', href: '/admin/settings/security' },
    ],
  },
  {
    title: 'Periksa jadwal otomatis',
    detail:
      'Tagihan bulanan, pengingat, isolir, dan backup berjalan dari Cron Jobs. Pastikan job yang dipakai dalam keadaan aktif dan riwayatnya tidak berisi error.',
    links: [{ label: 'Cron Jobs', href: '/admin/settings/cron' }],
  },
];

const S = {
  dashboard: 'Dashboard',
  customers: 'Pelanggan & Layanan',
  billing: 'Keuangan',
  network: 'Jaringan',
  infra: 'Infrastruktur',
  management: 'Manajemen',
  notify: 'Notifikasi',
};

export const GUIDES: PageGuide[] = [
  // Dashboard
  {
    path: '/admin',
    title: 'Dashboard',
    section: S.dashboard,
    summary: 'Ringkasan satu bulan: jumlah pelanggan, tagihan, pendapatan, sesi online, kondisi jaringan, dan tagihan yang perlu ditindak.',
    steps: [
      'Pakai Periode di bagian atas untuk melihat angka bulan lain. Tombol Segarkan mengambil data terbaru.',
      'Klik kartu angka (Total Pelanggan, Tagihan Belum Dibayar, Registrasi Menunggu, dan lainnya) untuk membuka daftarnya.',
      'Perlu Tindakan berisi tagihan yang mendekati jatuh tempo. Lihat semua membuka halaman Tagihan.',
      'Tren Keuangan punya pilihan 7, 30, dan 90 hari, atau 6 bulan.',
      'Ringkasan Jaringan menunjukkan sesi PPPoE dan hotspot, pelanggan terisolir, serta status FreeRADIUS. Tombol di bawahnya membuka Router, OLT, dan FreeRADIUS.',
      'Aksi Cepat berisi menu yang sering dipakai, misalnya Tambah Pelanggan. Isinya menyesuaikan hak akses akun.',
      'Tekan Ctrl K (atau klik ikon cari di bilah atas) untuk mencari pelanggan, tagihan, tiket, atau menu dari halaman mana pun.',
    ],
    notes: [
      'Angka pendapatan hanya menghitung tagihan dan voucher yang sudah lunas pada bulan yang dipilih.',
      'Sapaan di atas dashboard memakai nama lengkap akun yang sedang login, perannya, dan waktu setempat. Bila nama lengkap kosong, yang tampil username.',
      'Klik tombol tema di bilah atas untuk memilih Terang, Gelap, atau Sistem (mengikuti pengaturan perangkat).',
    ],
  },

  // Pelanggan & Layanan
  {
    path: '/admin/pppoe/users',
    title: 'Data Pelanggan',
    section: S.customers,
    summary: 'Daftar pelanggan internet rumah. Setiap pelanggan adalah akun PPPoE di RADIUS dengan paket, area, tanggal tagihan, dan status (aktif, isolir, stop).',
    steps: [
      'Kartu di bagian atas menampilkan Pelanggan Aktif beserta total pelanggan, lalu pendaftaran dan perpanjangan bulan ini, isolir, dan diblokir. Angka status dihitung dari seluruh pelanggan, tidak terpengaruh pencarian, filter, atau halaman yang sedang dibuka.',
      'Klik Tambah Pengguna untuk membuka formulir Registrasi Pelanggan Baru. Isinya dijelaskan di panduan halaman itu.',
      'Saring daftar per status (termasuk Stop) dan per Instalatur: Semua, satu instalatur, atau Belum ditentukan. Tabel punya kolom Instalatur.',
      'Impor memuat banyak pelanggan dari Excel atau CSV (maksimal 1000 baris). Unduh Template Excel dulu, dan pastikan nama paket serta router sama persis dengan yang ada di sistem.',
      'Sync Audit membandingkan data panel dengan MikroTik dan menawarkan perbaikannya. Periksa daftarnya sebelum menyetujui penghapusan secret.',
      'Centang beberapa pelanggan untuk Edit massal (router, hari tagihan, auto isolir), ubah status, atau Kirim Notifikasi: gangguan, tagihan, dan bukti pembayaran.',
      'Dari menu aksi di daftar: ubah data dan paket, Sync RADIUS, cetak invoice, tandai lunas, janji bayar, atau Perpanjang Manual.',
      'Klik nama pelanggan untuk membuka detailnya: tagihan, add-on, janji bayar, dan foto.',
    ],
    notes: [
      'Mengubah username atau password di sini langsung berlaku di RADIUS; pelanggan perlu reconnect.',
      'Pelanggan dengan Auto-Renewal aktif diperpanjang otomatis dari saldonya 3 hari sebelum masa aktif habis, selama saldo cukup.',
      'Tanggal Isolir boleh dikosongkan, sistem menghitungnya dari tanggal tagihan dan masa tenggang.',
      'Tanggal isolir pascabayar dihitung otomatis, dan jatuh tempo tagihan tetap sama setiap bulan. Sama dengan tanggal tagihan: isolir selalu kembali ke tanggal tagihan, walau pelanggan bayar terlambat. Otomatis mengikuti tanggal bayar: bayar tanggal 10 berarti isolir berikutnya tanggal 10 bulan depan, baik pelanggan sedang terisolir maupun tidak. Pelanggan tidak diisolir sebelum tagihannya lewat jatuh tempo.',
      'Atur pilihan untuk semua pelanggan di Pengaturan Isolasi, lalu klik Terapkan ke semua pelanggan pascabayar. Pelanggan baru mengikuti pengaturan itu. Untuk sebagian pelanggan, pakai Edit Massal.',
      'Pada pilihan Otomatis mengikuti tanggal bayar, pelanggan yang punya dua tagihan lewat jatuh tempo tetap diisolir walau Tanggal Isolirnya belum lewat.',
    ],
    related: [
      { label: 'Instalatur', href: '/admin/pppoe/installers' },
      { label: 'Pelanggan Berhenti', href: '/admin/pppoe/stopped' },
      { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
      { label: 'PPPoE Online', href: '/admin/sessions/pppoe' },
      { label: 'Tagihan', href: '/admin/invoices' },
    ],
  },
  {
    path: '/admin/pppoe/users/new',
    title: 'Tambah Pelanggan',
    section: S.customers,
    summary: 'Formulir Registrasi Pelanggan Baru dalam tiga tahap: Data Pelanggan, Data Pembayaran, dan Data Secret.',
    steps: [
      'Data Pelanggan: nama, nomor WhatsApp, foto KTP, dan lokasi GPS wajib diisi. Pakai GPS Saya mengambil lokasi perangkat Anda, atau pilih titiknya di peta.',
      'Data Pembayaran: pilih Paket Internet.',
      'Pilih tipe langganan: Postpaid (jatuh tempo tanggal tetap tiap bulan) atau Prepaid (masa aktif bertambah sejak tanggal bayar).',
      'Tagihan pertama. Pascabayar: cukup saklar Hitung prorata (menyala secara bawaan); saat daftar hanya ada biaya pemasangan. Prabayar: pilih Bayar di awal atau Bayar setelah pemakaian; saklar prorata ada di Bayar di awal.',
      'Isi Biaya pemasangan bila ada. Kolom ini opsional: boleh dikosongkan, diisi 0, atau diisi nominal berapa pun. Untuk pascabayar kolom ini selalu tampil; untuk prabayar kolom tampil bersama pilihan Bayar di awal.',
      'Pilih Instalatur (pemasang) bila ada. Hanya instalatur aktif yang bisa dipilih; pelanggan yang didaftarkan teknisi lewat PSB otomatis diberi instalatur dari teknisinya.',
      'Data Secret, Tipe Koneksi. PPPoE: pelanggan login dengan username dan password, sama dengan yang dipasang di ONT. Static IP (ARP) dan Static IP (Hotspot Binding): tanpa login, IP Address wajib diisi dan MAC disarankan.',
      'Pilih NAS / Router tempat pelanggan tersambung, lalu Area.',
      'IP Statis PPPoE boleh dikosongkan: pelanggan mendapat IP dari pool paketnya. Isi hanya bila perlu IP tetap, dan pakai alamat di luar rentang pool agar tidak bentrok.',
      'Aksi Jatuh Tempo: Isolir Internet untuk isolir otomatis, atau Tetap Terhubung agar tidak pernah diisolir otomatis.',
      'Periksa ringkasannya, lalu klik Daftarkan Pelanggan.',
    ],
    notes: [
      'Buat PPP Secret di MikroTik hanya muncul untuk router mode RADIUS. Biarkan kosong, kecuali Anda ingin cadangan login di router.',
      'Pascabayar tidak membayar layanan di awal. Yang ditagih saat mendaftar hanya biaya pemasangan; bila biayanya 0 atau kosong, tidak ada tagihan. Layanan ditagih lewat tagihan bulanan yang dibuat otomatis tiap tanggal 1. Prabayar: tagihan pertama berisi paket ditambah biaya pemasangan.',
      'Tagihan awal pelanggan baru hanya terlihat di admin. Pelanggan tidak dikirimi tagihan atau pengingat jatuh tempo untuk tagihan itu, jadi lunasi lewat Tagihan, Tandai lunas di daftar pelanggan, kolektor, atau bukti bayar manual.',
      'Pelanggan baru dihubungi setelah layanan aktif: info akun (username, password, paket) dikirim lewat WhatsApp dan email saat tagihan awal dilunasi. Bila tidak ada tagihan awal, info akun langsung dikirim saat pelanggan dibuat.',
      'PRORATA, cara setting pascabayar: 1) pilih paket, 2) tipe Postpaid, 3) pilih Tanggal Tagihan (1 sampai 28), 4) pastikan Hitung prorata menyala, 5) cek baris Tagihan layanan pertama (nominal dan jatuh tempo), 6) simpan. Di APK admin: Tipe langganan Pascabayar, lalu nyalakan Prorata tagihan pertama. Matikan hanya untuk pelanggan lama yang dipindahkan.',
      'PRORATA pascabayar: hanya tagihan bulanan pertama yang diprorata, bulan berikutnya penuh. Contoh paket Rp 150.000, daftar 23 Januari, tanggal tagihan 10: tagihan 1 Februari Rp 87.100, jatuh tempo 10 Februari. Lalu 1 Maret Rp 150.000, jatuh tempo 10 Maret.',
      'PRORATA ditambah 1 bulan: terjadi bila tanggal tagihan terdekat sudah lewat sebelum tagihan otomatis tanggal 1. Contoh daftar 10 Januari, tanggal tagihan 20: tagihan 1 Februari Rp 198.400 (Rp 48.400 untuk 10 sampai 20 Januari, ditambah Rp 150.000), jatuh tempo 20 Februari.',
      'PRORATA sisa kurang dari 7 hari: tidak dibuat tagihan kecil, jumlahnya digabung ke tagihan berikutnya. Contoh daftar 28 Januari, tanggal tagihan 1: tidak ada tagihan 1 Februari; tagihan 1 Maret Rp 169.400 (Rp 19.400 ditambah Rp 150.000).',
      'PRORATA, rumus: harga paket setelah diskon x sisa hari sampai tanggal tagihan / jumlah hari dari tanggal tagihan sebelumnya sampai berikutnya, dibulatkan ke atas per Rp 100, tidak melebihi harga paket. Daftar tepat di tanggal tagihan berarti satu bulan penuh. PPN dihitung di atasnya. Add-on dan biaya pemasangan tidak diprorata.',
      'PRORATA prabayar: ditagih saat mendaftar, hanya untuk paket berdurasi 1 bulan. Paket harian, jam, atau lebih dari 1 bulan, atau Tanggal Expired yang diisi manual, ditagih satu paket penuh. Sisa kurang dari 7 hari ditambah 1 bulan penuh pada tagihan yang sama.',
      'PRORATA berlaku di Tambah Pelanggan, Pendaftaran Online, Approval Teknisi (dihitung sejak disetujui), dan impor massal dengan kolom Tagihan Pertama berisi prorate. Pelanggan yang didaftarkan sebelum pembaruan dan tagihan yang sudah terbit tidak berubah. Tanggal Register yang sudah lewat satu siklus dianggap pelanggan lama dan ditagih penuh.',
      'PRORATA, bila nominal tidak sesuai, periksa: sistem sudah diperbarui; saklar Hitung prorata menyala saat mendaftar; pelanggan didaftarkan setelah pembaruan; belum ada tagihan sebesar satu bulan paket sebelumnya; dan catatan tagihan berisi hitungan Prorata. Tagihan manual yang nilainya di bawah harga paket tidak menghapus prorata.',
    ],
    related: [
      { label: 'Data Pelanggan', href: '/admin/pppoe/users' },
      { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
      { label: 'Kelola Area', href: '/admin/pppoe/areas' },
    ],
  },
  {
    path: '/admin/pppoe/profiles',
    title: 'Paket Layanan',
    section: S.customers,
    summary: 'Paket internet yang dijual: harga, kecepatan, dan masa berlaku. Setiap paket menjadi group di RADIUS, dan group itu memilih PPP profile dengan nama yang sama di MikroTik.',
    steps: [
      'Klik Tambah Paket PPPoE. Isi Nama Paket, Kecepatan (download dan upload), Harga Jual, dan Masa Aktif.',
      'Grup RADIUS mengikuti nama paket. Nama ini juga menjadi nama PPP profile di MikroTik, jadi jangan diubah setelah dipakai pelanggan.',
      'RADIUS IP Pool: biarkan Auto. Pilihan ini hanya berpengaruh bila modul IP pool FreeRADIUS diaktifkan; lihat panduan IP Pool.',
      'Harga Modal, PPN, dan Pengaturan Burst bersifat opsional.',
      'Simpan. Kolom RADIUS harus Tersinkron; bila Tertunda, klik ikon Sync ke RADIUS.',
      'Klik ikon WiFi (Sync ke MikroTik), centang routernya, lalu isi Nama Pool, IP Range Pool, dan IP Lokal PPP. Klik Test Koneksi, lalu Sync. Langkah ini membuat IP pool dan PPP profile di router, sehingga pelanggan mendapat IP.',
    ],
    notes: [
      'FUP: isi Kuota FUP dan kecepatan setelah habis. Dicek tiap 10 menit, direset tanggal 1. Pemakaian dihitung sejak FUP diaktifkan untuk sesi yang sudah berjalan. Perlu login RADIUS dan Interim-Update di router.',
      'Contoh isian Sync ke MikroTik. Nama Pool: pppoe-pool. IP Range Pool: 10.10.20.2-10.10.20.254. IP Lokal PPP: 10.10.20.1. IP Lokal adalah gateway pelanggan dan tidak boleh masuk ke dalam rentang pool.',
      'Bila Nama Pool dikosongkan, PPP profile dibuat tanpa IP pool. Pelanggan bisa login tetapi tidak mendapat IP, kecuali memakai IP Statis.',
      'Beberapa paket boleh memakai pool yang sama. Pakai pool berbeda hanya bila ingin membedakan rentang IP per paket.',
      'Bila pool sudah ada di MikroTik, IP Range Pool diabaikan dan isinya tidak diubah. Tambah rentangnya langsung di MikroTik (IP > Pool).',
      'Sync gagal menulis: user API di MikroTik butuh izin read, write, dan api.',
      'Paket yang masih dipakai pelanggan tidak bisa dihapus. Pindahkan pelanggannya dulu.',
    ],
    related: [{ label: 'Data Pelanggan', href: '/admin/pppoe/users' }, { label: 'IP Pool', href: '/admin/ippool' }, { label: 'Router / NAS', href: '/admin/network/routers' }],
  },
  {
    path: '/admin/pppoe/areas',
    title: 'Kelola Area',
    section: S.customers,
    summary: 'Wilayah layanan (RT, perumahan, desa) untuk mengelompokkan pelanggan, menyaring laporan, dan membagi tugas kolektor.',
    steps: ['Klik Tambah Area dan beri nama yang dikenali tim lapangan.', 'Pilih area saat menambah pelanggan.', 'Tugaskan area ke kolektor di Kelola Kolektor.'],
    notes: ['Area hanya bisa dihapus bila tidak ada pelanggan di dalamnya.'],
    related: [{ label: 'Kelola Kolektor', href: '/admin/collectors' }],
  },
  {
    path: '/admin/pppoe/installers',
    title: 'Instalatur',
    section: S.customers,
    summary: 'Daftar pemasang (instalatur) untuk mengelompokkan pelanggan, tagihan, dan pendapatan per pemasang.',
    steps: [
      'Klik Tambah instalatur, isi nama, dan simpan. Bisa dihubungkan ke akun teknisi.',
      'Pilih instalatur di form tambah dan ubah pelanggan. Pelanggan PSB yang didaftarkan teknisi otomatis mendapat instalatur dari teknisinya.',
      'Klik Isi dari data PSB untuk mengisi pelanggan PSB lama sekaligus.',
      'Klik jumlah pelanggan pada sebuah instalatur untuk membuka Data Pelanggan dengan filter itu. Tautan Pelanggan tanpa instalatur menampilkan yang belum ditentukan.',
      'Pakai filter Instalatur di Data Pelanggan, Tagihan, Riwayat Transaksi, dan Export Data. Tagihan dan Riwayat Transaksi juga bisa dikelompokkan per instalatur, dengan ringkasan jumlah dan total di atas daftar.',
      'Export Data punya jenis laporan Pendapatan per Instalatur.',
    ],
    notes: [
      'Instalatur tidak bisa dihapus, hanya dinonaktifkan, agar riwayat pelanggan yang sudah terhubung tetap utuh. Instalatur nonaktif tetap tersimpan pada pelanggan lamanya tetapi tidak muncul sebagai pilihan baru.',
      'Di Riwayat Transaksi, transaksi tanpa pelanggan (pengeluaran, voucher, deposit agen) masuk kelompok Bukan transaksi pelanggan.',
      'Aplikasi Android admin punya menu Instalatur (tambah, ubah, aktif atau nonaktif, Isi dari data PSB), isian Instalatur di form pelanggan, filter instalatur di daftar pelanggan, dan baris Instalatur di detail. Filter dan pengelompokan di Tagihan dan Riwayat Transaksi hanya ada di panel web.',
    ],
    related: [
      { label: 'Data Pelanggan', href: '/admin/pppoe/users' },
      { label: 'Tagihan', href: '/admin/invoices' },
      { label: 'Riwayat Transaksi', href: '/admin/keuangan' },
      { label: 'Laporan & Analitik', href: '/admin/laporan' },
    ],
  },
  {
    path: '/admin/pppoe/addons',
    title: 'Layanan Tambahan',
    section: S.customers,
    summary: 'Biaya di luar paket, misalnya sewa STB, IPTV, atau IP publik, yang ikut masuk ke tagihan pelanggan.',
    steps: [
      'Klik Tambah Addon, isi nama dan harga.',
      'Pilih Bulanan bila ditagih setiap bulan, Sekali bayar bila hanya sekali.',
      'Pasang addon ke pelanggan dari tab Add-ons di detail pelanggan.',
    ],
  },
  {
    path: '/admin/pppoe/approvals',
    title: 'Approval Teknisi',
    section: S.customers,
    summary: 'Pelanggan yang didaftarkan teknisi dari lapangan menunggu dicek di sini sebelum akunnya aktif.',
    steps: ['Periksa data, foto KTP, dan lokasi GPS.', 'Klik Setujui untuk mengaktifkan akun, atau Tolak dengan alasan yang jelas agar teknisi bisa memperbaiki.'],
    notes: ['Pascabayar otomatis diprorata sejak tanggal disetujui: tagihan bulanan pertama hanya sesuai hari pakai. Contoh: paket Rp 150.000, disetujui 23 Januari, tanggal tagihan 10, tagihan 1 Februari Rp 87.100.'],
    related: [{ label: 'Kelola Teknisi', href: '/admin/technicians' }],
  },
  {
    path: '/admin/pppoe/registrations',
    title: 'Pendaftaran Online',
    section: S.customers,
    summary: 'Calon pelanggan yang mendaftar sendiri dari halaman daftar. Alurnya: Tertunda, Disetujui, lalu Terinstal.',
    steps: [
      'Hubungi calon pelanggan dan cek lokasinya di peta.',
      'Klik Terima Pendaftaran: tentukan biaya instalasi (boleh 0 atau kosong), sistem membuat akun PPPoE. Pelanggan pascabayar hanya ditagih biaya instalasi; tanpa biaya itu tidak ada tagihan awal dan tagihan layanan pertama dibuat otomatis bulan depan. Tagihan awal dan link bayar tidak dikirim ke pelanggan; info akun dikirim setelah tagihan itu lunas, atau langsung bila tidak ada tagihan. Setelah disetujui, username dan password tampil di layar untuk Anda simpan.',
      'Nyalakan atau matikan Hitung prorata untuk tagihan pertama. Menyala: pelanggan hanya ditagih sampai tanggal tagihan, sebanding dengan jumlah hari yang tersisa, dan masa aktifnya berakhir di tanggal itu. Mati: ditagih satu paket penuh. Untuk pascabayar, yang ditagih di awal hanya biaya instalasi, dan tagihan bulanan pertama nanti diprorata. Rincian jumlah tampil sebelum disetujui.',
      'Contoh pascabayar dengan prorata: paket Rp 150.000, disetujui 23 Januari, tanggal tagihan 10. Saat disetujui hanya biaya instalasi; tagihan 1 Februari Rp 87.100, jatuh tempo 10 Februari. Contoh lain ada di panduan Tambah Pelanggan.',
      'Pascabayar menyala secara bawaan. Prabayar mati secara bawaan, dan prorata prabayar hanya untuk paket berdurasi 1 bulan: pilih Tanggal perpanjangan tetap, dan pelanggan memperpanjang di tanggal itu setiap bulan.',
      'Bila sisa hari sebelum tanggal tagihan kurang dari 7, tagihan pertama sekaligus mencakup satu bulan berikutnya, supaya pelanggan tidak menerima tagihan kecil lalu tagihan penuh beberapa hari kemudian.',
      'Setelah teknisi memasang, klik Tandai Sudah Terpasang. Invoice instalasi dibuat dan dikirim.',
    ],
  },
  {
    path: '/admin/suspend-requests',
    title: 'Permintaan Suspend',
    section: S.customers,
    summary: 'Pelanggan bisa minta cuti langganan sementara (misalnya mudik). Permintaan masuk ke sini untuk disetujui.',
    steps: [
      'Cek periode dan alasan yang diajukan.',
      'Setujui: pada tanggal mulai pelanggan diisolir (tidak bisa internetan), dan pada tanggal selesai permintaan ditandai selesai dan pelanggan dipulihkan ke aktif secara otomatis.',
      'Tolak dengan catatan bila tidak bisa dipenuhi. Pelanggan mendapat pemberitahuan atas keputusan ini.',
    ],
    notes: [
      'Pelanggan yang sedang cuti tidak ikut dihentikan oleh Auto Stop. Penerapan dan pemulihan cuti dijalankan oleh job Suspend Check tiap jam.',
      'Bila cuti berakhir sementara pelanggan masih punya tagihan lewat jatuh tempo, pelanggan tidak dipulihkan dan tetap diisolir sampai tagihannya dibayar.',
    ],
    related: [{ label: 'Pelanggan Berhenti', href: '/admin/pppoe/stopped' }],
  },
  {
    path: '/admin/pppoe/stopped',
    title: 'Pelanggan Berhenti',
    section: S.customers,
    summary: 'Pelanggan berstatus stop: berhenti berlangganan, atau dihentikan otomatis oleh Auto Stop karena menunggak lebih dari 30 hari.',
    steps: [
      'Cari berdasarkan nama, username, ID, telepon, paket, atau area. Kolom Berhenti menunjukkan sudah berapa lama pelanggan berhenti.',
      'Bila muncul peringatan Auto Stop, daftar di dalamnya adalah pelanggan yang kemungkinan salah dihentikan, lengkap dengan alasannya. Periksa lalu aktifkan kembali.',
      'Klik Aktifkan pada satu pelanggan, atau centang beberapa (atau Pilih semua di halaman ini) lalu aktifkan sekaligus. Akses RADIUS, MikroTik, dan sesi dipulihkan.',
      'Hapus permanen hanya untuk pelanggan yang memang sudah tidak akan kembali, dan meminta password admin.',
    ],
    notes: [
      'Auto Stop hanya menghentikan pelanggan yang auto-isolirnya aktif, tidak berubah 30 hari, tidak sedang cuti, dan menunggak lebih dari 30 hari (prabayar lewat masa aktif, postpaid tagihan lewat jatuh tempo). Setiap penghentian otomatis tercatat di Log Aktivitas.',
      'Job Auto Stop bawaannya nonaktif. Aktifkan di Cron Jobs bila ingin dipakai.',
      'Alat Cek Salah Auto-Stop menampilkan pelanggan yang dihentikan padahal tidak memenuhi syarat itu, supaya bisa dipulihkan.',
    ],
    related: [
      { label: 'Cron Jobs', href: '/admin/settings/cron' },
      { label: 'Permintaan Suspend', href: '/admin/suspend-requests' },
      { label: 'Log Aktivitas', href: '/admin/logs/activity' },
    ],
  },
  {
    path: '/admin/hotspot/voucher',
    title: 'Voucher Hotspot',
    section: S.customers,
    summary: 'Membuat, mencetak, mengirim, dan memantau voucher hotspot per batch.',
    steps: [
      'Pilih Paket Hotspot dan jumlah voucher, atur Konfigurasi Kode (username sama dengan password atau berbeda, prefix, panjang), lalu Generate Voucher.',
      'Router dan agen boleh dikosongkan. Tanpa router, voucher berlaku di semua router. Kunci MAC Address membuat voucher hanya bisa dipakai di perangkat pertama yang login.',
      'Saring per batch, lalu cetak dengan tombol Cards (memakai template) atau PDF, atau unduh Excel.',
      'Tambah User membuat satu akun hotspot dengan username dan password sendiri. Impor memuat kode dari file CSV.',
      'Kirim voucher ke pembeli lewat WhatsApp dari menu aksi.',
      'Agen bisa membuat dan mencetak voucher sendiri dari aplikasi agen, memakai desain template yang aktif di sini (A4 atau thermal Bluetooth).',
      'Status Menunggu berarti belum dipakai, Aktif sedang berjalan, dan Kedaluwarsa sudah habis.',
    ],
    notes: [
      'Generate massal sampai 25.000 voucher bisa memakan waktu; jangan tutup halaman sampai selesai.',
      'Voucher ditolak di halaman login hotspot: pastikan RADIUS aktif di hotspot (/ip hotspot profile print harus menampilkan use-radius=yes) dan router terdaftar di Router / NAS.',
    ],
    related: [
      { label: 'Paket Hotspot', href: '/admin/hotspot/profile' },
      { label: 'Template Voucher', href: '/admin/hotspot/template' },
    ],
  },
  {
    path: '/admin/hotspot/profile',
    title: 'Paket Hotspot',
    section: S.customers,
    summary: 'Jenis voucher yang dijual: kecepatan, masa aktif, kuota, durasi pemakaian, harga modal, harga jual, dan fee reseller.',
    steps: [
      'Siapkan hotspot di MikroTik dulu (IP > Hotspot > Hotspot Setup). IP pengguna hotspot berasal dari pool yang dibuat di langkah itu, bukan dari panel.',
      'Buat user profile di MikroTik dengan nama yang sama dengan Group Profile, misalnya: /ip hotspot user profile add name=salfanetradius.',
      'Klik Tambah Profil, beri nama yang mudah dibaca, misalnya 3Jam-5M.',
      'Group Profile: nama user profile di MikroTik tadi. Bawaannya salfanetradius. Bila isian ini dikosongkan, sistem memakai nama SALFANET.',
      'Isi kecepatan, masa aktif, dan harga. Harga jual adalah harga modal ditambah fee reseller.',
      'Masa aktif dihitung sejak voucher pertama kali dipakai. Kuota Data dan Durasi Penggunaan membatasi pemakaian selama masa aktif itu; kosongkan bila tanpa batas.',
      'Aktifkan Akses Agen agar bisa dijual agen, dan Akses E-Voucher agar bisa dibeli di halaman publik.',
    ],
    notes: [
      'Sync ke Router Local hanya untuk router dengan mode autentikasi Local Only. Router mode RADIUS tidak membutuhkannya.',
      'Pada mode RADIUS, jumlah perangkat per voucher mengikuti shared-users pada user profile di MikroTik. Samakan dengan isian Shared Users.',
      'Paket yang sudah punya voucher tidak bisa dihapus.',
    ],
    related: [
      { label: 'Voucher', href: '/admin/hotspot/voucher' },
      { label: 'Router / NAS', href: '/admin/network/routers' },
    ],
  },
  {
    path: '/admin/hotspot/template',
    title: 'Template Voucher',
    section: S.customers,
    summary: 'Desain cetak voucher. Ada model bawaan (termasuk 50 dan 60 voucher per A4) dan template HTML sendiri.',
    steps: [
      'Klik Tambah Template, pilih model bawaan atau tempel HTML sendiri. Tombol template bawaan menambahkan model yang belum ada sekaligus.',
      'Atur warna bila model mendukungnya, lalu lihat Preview.',
      'Tandai satu template sebagai Default untuk cetak cepat.',
    ],
  },
  {
    path: '/admin/hotspot/evoucher',
    title: 'E-Voucher',
    section: S.customers,
    summary: 'Pembelian voucher online oleh pelanggan umum di halaman /evoucher. Voucher dikirim otomatis lewat WhatsApp atau email setelah lunas.',
    steps: [
      'Agar paket tampil di halaman beli, aktifkan Akses E-Voucher di Paket Hotspot dan minimal satu Payment Gateway.',
      'Pantau pesanan yang Tertunda; link bayarnya berlaku 24 jam.',
      'Pesanan lunas menampilkan kode voucher dan status WhatsApp-nya. Bila tertulis "WA gagal, dicoba lagi otomatis", sistem mengulang sendiri sampai 24 jam.',
      'Klik Kirim Ulang Voucher bila pembeli belum menerima kodenya, atau salin kodenya dan kirim dari HP Anda.',
      'Klik Batalkan Pesanan untuk pesanan yang tidak akan dibayar.',
    ],
    related: [{ label: 'Payment Gateway', href: '/admin/payment-gateway' }],
  },
  {
    path: '/admin/hotspot/agent',
    title: 'Daftar Agen',
    section: S.customers,
    summary: 'Reseller voucher. Agen login di portal /agen, membeli voucher dari saldonya, dan menjualnya kembali.',
    steps: [
      'Klik Tambah Agen: isi nama, telepon, dan router tempat voucher agen dipakai.',
      'Isi saldo agen lewat Sesuaikan Saldo, atau setujui deposit yang diajukan agen.',
      'Lihat stok voucher dan riwayat penjualan tiap agen.',
      'Agen juga bisa memakai aplikasi Android agen: bagikan APK dari Download APK. Agar notifikasi push jalan, daftarkan id.my.salfa.agent_app di Firebase dan unggah ulang google-services.json di Download APK.',
    ],
    related: [
      { label: 'Deposit Agen', href: '/admin/hotspot/agent/deposits' },
      { label: 'Laporan Reseller', href: '/admin/hotspot/agent-report' },
    ],
  },
  {
    path: '/admin/hotspot/agent-report',
    title: 'Laporan Reseller',
    section: S.customers,
    summary: 'Penjualan voucher per agen, harian atau bulanan: stok, terjual, pendapatan, komisi agen, dan bagian admin.',
    steps: ['Pilih jenis laporan, periode, dan agen.', 'Klik Generate, lalu buka Detail untuk rincian per paket.'],
  },
  {
    path: '/admin/topup-requests',
    title: 'Permintaan Top-Up',
    section: S.billing,
    summary: 'Permintaan isi saldo dari agen beserta bukti transfernya.',
    steps: ['Buka bukti transfer dan cocokkan dengan mutasi rekening.', 'Setujui untuk menambah saldo agen, atau Tolak bila tidak sesuai.'],
  },
  {
    path: '/admin/isolated-users',
    title: 'Pelanggan Isolir',
    section: S.customers,
    summary: 'Pelanggan yang sedang diisolir karena menunggak, lengkap dengan tunggakan dan status koneksinya.',
    steps: [
      'Salin atau buka link bayar pelanggan, lalu kirim lewat WhatsApp dengan tombol Kirim WA.',
      'Lihat daftar invoice yang belum dibayar per pelanggan.',
      'Begitu tagihan lunas, isolir dibuka otomatis.',
    ],
    related: [{ label: 'Pengaturan Isolasi', href: '/admin/settings/isolation' }],
  },
  {
    path: '/admin/ont-removal-tasks',
    title: 'Tugas Cabut ONT',
    section: S.customers,
    summary: 'Perintah mengambil perangkat dari pelanggan terisolir yang berhenti berlangganan. Hanya admin yang bisa memerintahkannya.',
    steps: ['Klik Buat Tugas, pilih pelanggan terisolir, lalu pilih teknisi, kolektor, atau keduanya.', 'Penerima melihat tugas di portal atau aplikasinya dan menandai Selesai setelah perangkat diambil. Bila dua-duanya ditugaskan, yang selesai lebih dulu menutup tugas.'],
    notes: ['Tugas dibatalkan otomatis bila pelanggan melunasi tagihan atau aktif kembali.', 'Kolektor tidak bisa membuat tugas cabut ONT sendiri.'],
  },
  {
    path: '/admin/settings/isolation',
    title: 'Pengaturan Isolasi',
    section: S.customers,
    summary: 'Aturan isolir otomatis: kapan pelanggan diisolir, dan apa yang masih bisa dibuka saat terisolir.',
    steps: [
      'Aktifkan Auto Isolasi. Pemeriksaan berjalan setiap jam.',
      'Isi masa tenggang dalam hari. Prepaid diisolir setelah masa aktif habis ditambah masa tenggang; Postpaid setelah tagihannya lewat jatuh tempo ditambah masa tenggang.',
      'IP Pool untuk User Isolir: isi format CIDR, contoh 192.168.200.0/24. Pakai jaringan khusus yang tidak dipakai pelanggan aktif, LAN, atau VPN.',
      'IP Server (untuk MikroTik NAT): isi IP server billing yang bisa dijangkau router. Bila router tersambung lewat VPN, isi IP VPN server, contoh 10.200.0.1. Bila tidak, isi IP publik atau LAN server. Tidak bisa memakai nama domain.',
      'Rate Limit: format upload/download, contoh 64k/64k.',
      'Klik Simpan Pengaturan minimal sekali, walau tidak ada yang diubah. Saat itulah grup isolir di RADIUS dibuat.',
      'Lanjutkan ke Setup MikroTik untuk memasang script di router.',
    ],
    notes: [
      'Izinkan DNS dan Akses Payment harus aktif agar pelanggan terisolir tetap bisa membuka halaman bayar.',
      'Bila IP Pool atau IP Server diubah, pasang ulang script di semua router.',
    ],
    related: [
      { label: 'Setup MikroTik', href: '/admin/settings/isolation/mikrotik' },
      { label: 'Template Notif Isolasi', href: '/admin/settings/isolation/templates' },
    ],
  },
  {
    path: '/admin/settings/isolation/mikrotik',
    title: 'Setup MikroTik',
    section: S.customers,
    summary: 'Script MikroTik yang dibuat dari pengaturan isolasi Anda: IP pool pool-isolir, PPP profile isolir, firewall, dan NAT redirect ke halaman bayar.',
    steps: [
      'Lihat kotak Pengaturan Saat Ini. Server IP harus berupa alamat IP; bila belum, isi dulu di Pengaturan Isolasi.',
      'Pasang RADIUS Script dari Router / NAS lebih dulu, baru script ini.',
      'Klik Copy All Scripts lalu tempel di terminal MikroTik, atau Download Complete Script. Ulangi di setiap router NAS.',
      'Di IP > Firewall > Filter, geser semua aturan isolir ke atas aturan drop yang sudah ada.',
      'Uji dengan satu pelanggan: isolir, lalu cek /ppp active print. IP-nya harus dari pool-isolir dan browser diarahkan ke halaman isolir.',
    ],
    notes: [
      'Jangan mengganti nama pool-isolir dan isolir. Sistem mencari kedua nama itu.',
      'Hapus aturan isolir lama sebelum menempel ulang script, karena aturan firewall dan NAT akan dobel.',
      'Jangan pasang masquerade untuk lalu lintas pelanggan isolir ke server billing. Server mengenali pelanggan isolir dari IP aslinya.',
    ],
    related: [{ label: 'Pengaturan Isolasi', href: '/admin/settings/isolation' }, { label: 'Router / NAS', href: '/admin/network/routers' }],
  },
  {
    path: '/admin/referrals',
    title: 'Daftar Referral',
    section: S.customers,
    summary: 'Pelanggan yang mengajak pelanggan baru dan reward saldo yang menjadi haknya.',
    steps: ['Reward Pending menunggu syaratnya terpenuhi (sesuai Pengaturan Referral).', 'Klik Kreditkan untuk memasukkan saldo secara manual, atau Kadaluarkan bila tidak berlaku.'],
    related: [{ label: 'Pengaturan Referral', href: '/admin/settings/referral' }],
  },
  {
    path: '/admin/settings/referral',
    title: 'Pengaturan Referral',
    section: S.customers,
    summary: 'Program Ajak Teman: besar bonus untuk pengajak dan kapan bonus diberikan.',
    steps: ['Aktifkan sistem referral.', 'Pilih kapan reward diberikan: setelah pembayaran pertama (disarankan) atau saat registrasi.', 'Isi nominal bonus, lalu simpan.'],
  },

  // Keuangan
  {
    path: '/admin/invoices',
    title: 'Tagihan',
    section: S.billing,
    summary: 'Semua invoice pelanggan. Tagihan prabayar dibuat otomatis setiap pagi untuk pelanggan yang jatuh temponya masuk rentang hari di Pengaturan > Perusahaan (bawaan 7 hari). Tagihan pascabayar dibuat otomatis hanya pada tanggal 1 setiap bulan (zona waktu perusahaan).',
    steps: [
      'Pilih tab Tertunda (belum dibayar), Lunas, atau Semua, dan pilih bulannya.',
      'Tagihan bulanan pertama pelanggan pascabayar baru yang memakai prorata otomatis berisi jumlah prorata, baik dari jadwal tanggal 1 maupun dari Generate Tagihan. Keterangan hitungannya tersimpan di catatan tagihan.',
      'Generate Tagihan membuat tagihan manual untuk semua pelanggan atau satu pelanggan. Lewati jika tagihan bulan ini sudah ada mencegah tagihan dobel.',
      'Import CSV membuat banyak tagihan sekaligus. Username di file harus sama dengan username pelanggan.',
      'Ikon WhatsApp di baris tagihan mengirim pengingat; pada tagihan lunas, yang dikirim bukti bayarnya.',
      'Kirim pengingat satu pelanggan lewat WhatsApp, atau pilih beberapa invoice lalu Broadcast Tagihan.',
      'Salin link bayar untuk dikirim manual.',
      'Klik Tandai Lunas untuk pembayaran yang diterima di luar sistem. Pilih Diterima oleh (kantor atau kolektor) dan metodenya, Tunai atau Transfer. Bila diterima kolektor, pembayarannya masuk ke Setoran Kolektor.',
      'Cetak invoice atau export ke Excel/PDF. Export mengikuti filter yang aktif (bulan, tab, pencarian, instalatur) dan memuat kolom Instalatur.',
      'Saring per Instalatur, atau aktifkan pengelompokan per instalatur untuk melihat jumlah dan total tiap pemasang di atas daftar.',
    ],
    notes: [
      'Pembayaran lewat payment gateway dan QRIS Mandiri melunasi invoice otomatis; tidak perlu ditandai manual.',
      'Pengingat otomatis diatur di WhatsApp > Pengaturan Reminder.',
      'Tagihan bulan lalu yang belum lunas tidak hilang saat tagihan pascabayar bulan baru dibuat tanggal 1, jadi pelanggan bisa punya dua tagihan terbuka sekaligus.',
      'Tombol Generate Tagihan dan menjalankan job dari halaman Cron Jobs tidak terikat tanggal 1; keduanya bisa dipakai kapan saja.',
    ],
    related: [
      { label: 'Pengaturan Reminder', href: '/admin/settings/whatsapp?tab=notifications' },
      { label: 'Perusahaan', href: '/admin/settings/company' },
    ],
  },
  {
    path: '/admin/invoices/tunggakan',
    title: 'Daftar Tunggakan',
    section: S.billing,
    summary: 'Tagihan belum dibayar, dijumlahkan per pelanggan dan dikelompokkan menurut lama keterlambatan.',
    steps: [
      'Ketuk salah satu kelompok umur, misalnya 31–60 hari, untuk melihat pelanggan di kelompok itu saja.',
      'Saring per area atau router, atau cari nama, username, dan nomor HP.',
      'Kirim WA mengirim pengingat tagihan tertua lewat gateway. Manual membuka WhatsApp Anda sendiri dengan pesan yang sudah terisi, dipakai saat gateway terputus.',
      'Export CSV mengunduh daftar sesuai filter yang aktif.',
    ],
    notes: [
      'Hari keterlambatan dihitung dari tanggal jatuh tempo menurut zona waktu perusahaan.',
      'WA terakhir adalah pesan terakhir yang berhasil dikirim gateway ke nomor itu, apa pun isinya. Pesan yang dikirim manual tidak tercatat.',
    ],
    related: [
      { label: 'Tagihan', href: '/admin/invoices' },
    ],
  },
  {
    path: '/admin/payment-gateway',
    title: 'Payment Gateway',
    section: S.billing,
    summary: 'Cara bayar online untuk tagihan, perpanjangan, top-up, dan voucher: Midtrans, Xendit, Duitku, Tripay, dan QRIS Mandiri.',
    steps: [
      'Salin Webhook URL dan pasang di dashboard Midtrans, Xendit, Duitku, atau Tripay (di Tripay disebut URL Callback), agar pembayaran tercatat otomatis.',
      'Buka tab gateway, isi key dari akun gateway, pilih Sandbox untuk uji atau Production untuk transaksi nyata, lalu aktifkan dan simpan. Key Sandbox dan Production berbeda.',
      'QRIS Mandiri memakai QRIS rekening Anda sendiri tanpa biaya admin. Tempel Kode QRIS Statis, yaitu teks panjang yang diawali 000201, bukan gambarnya. Dapatkan dengan memindai QR memakai aplikasi pembaca QR.',
      'QRIS Mandiri: klik Generate pada Device Secret, lalu simpan. Setelah itu nyalakan Kasir QRIS di aplikasi Admin (Lainnya > Pembayaran) pada HP yang menerima notifikasi DANA, GoPay, atau bank.',
      'Angka Unik menambahkan beberapa rupiah ke nominal, misalnya Rp150.000 menjadi Rp150.017, supaya tiap pembayaran bisa dikenali. Pelanggan harus membayar persis nominal yang tampil.',
      'Pantau Webhook Logs untuk memastikan notifikasi dari gateway diterima.',
    ],
    notes: [
      'Webhook butuh Base URL yang bisa dibuka dari internet lewat HTTPS. Alamat lokal seperti 192.168.x.x tidak bisa dihubungi gateway.',
      'Bila pembayaran berhasil di gateway tetapi invoice belum lunas, cek Webhook Logs: biasanya Webhook URL belum terpasang atau key salah.',
      'Uang QRIS yang masuk tetapi tidak cocok dengan tagihan mana pun tampil di daftar tersendiri. Klik Cocokkan atau Abaikan.',
      'Tanpa Device Secret atau Kasir QRIS yang menyala, pembayaran QRIS Mandiri harus dikonfirmasi manual.',
      'Gunakan Simulasi Pembayaran QRIS untuk menguji alur tanpa HP Android.',
    ],
  },
  {
    path: '/admin/manual-payments',
    title: 'Pembayaran Manual',
    section: S.billing,
    summary: 'Konfirmasi transfer bank dari pelanggan beserta bukti transfernya.',
    steps: [
      'Buka Lihat Detail, cocokkan nominal dan nama pengirim dengan mutasi rekening.',
      'Setujui: invoice menjadi lunas dan pelanggan menerima pemberitahuan.',
      'Tolak dengan alasan bila bukti tidak sesuai.',
    ],
    related: [{ label: 'Rekening Bank', href: '/admin/payment/bank-accounts' }],
  },
  {
    path: '/admin/payment/bank-accounts',
    title: 'Rekening Bank',
    section: S.billing,
    summary: 'Rekening tujuan transfer yang ditampilkan di halaman pembayaran manual pelanggan.',
    steps: ['Klik Tambah Rekening, isi bank, nomor, dan nama pemilik persis seperti di buku tabungan.', 'Simpan Pengaturan.'],
  },
  {
    path: '/admin/keuangan',
    title: 'Riwayat Transaksi',
    section: S.billing,
    summary: 'Buku kas: pemasukan otomatis dari tagihan dan voucher, ditambah pemasukan dan pengeluaran yang dicatat manual.',
    steps: [
      'Pilih periode (bulan ini, bulan lalu, tahun ini) untuk melihat pendapatan, pengeluaran, dan saldo.',
      'Klik Tambah Transaksi untuk mencatat pemasukan lain atau pengeluaran.',
      'Klik Kategori untuk menambah kategori pemasukan atau pengeluaran, lalu export ke Excel atau PDF.',
      'Saring per Instalatur atau kelompokkan per instalatur untuk melihat pemasukan tiap pemasang. Transaksi dihubungkan ke pelanggannya dari nomor referensi.',
      'Hapus Sesuai Filter menghapus persis transaksi yang tampil, termasuk filter instalatur.',
    ],
    notes: [
      'Pembayaran yang dilunasi kolektor (tunai atau transfer, dari portal web atau aplikasi) dan tandai lunas oleh admin dicatat di kategori Pembayaran PPPoE. Pembayaran lama yang belum tercatat diisi oleh Rekonsiliasi Keuangan.',
      'Bukti transfer kolektor yang ditolak menghapus catatan pembayaran dan barisnya di sini.',
    ],
    related: [
      { label: 'Biaya Operasional', href: '/admin/keuangan/pengeluaran' },
      { label: 'Instalatur', href: '/admin/pppoe/installers' },
    ],
  },
  {
    path: '/admin/keuangan/pengeluaran',
    title: 'Biaya Operasional',
    section: S.billing,
    summary: 'Pengeluaran rutin yang dibayar dari pendapatan: bandwidth, gaji, alat, sewa, dan lainnya, dibandingkan dengan pendapatan bulan itu.',
    steps: [
      'Bila belum ada kategori, klik Pasang kategori bawaan.',
      'Klik Catat biaya untuk setiap pembayaran, isi kategori, jumlah, tanggal, dan keterangan.',
      'Lihat sisa pendapatan setelah biaya dan perbandingannya dengan bulan lalu.',
    ],
  },
  {
    path: '/admin/keuangan/kewajiban',
    title: 'Kewajiban BHP & USO',
    section: S.billing,
    summary: 'Menghitung BHP Telekomunikasi dan USO satu tahun buku untuk ISP berizin, dari pendapatan tanpa PPN dikurangi piutang tak tertagih dan interkoneksi.',
    steps: [
      'Buka Pengaturan, periksa tarif BHP 0,5% dan USO 1,25%, pilih dasar pendapatan sesuai pembukuan, isi NPWP dan nomor izin, lalu simpan. Menyimpan juga menyalakan pengingat setiap April.',
      'Periksa kategori pemasukan yang dihitung. Deposit, top-up, dan reward tidak dihitung sebagai pendapatan.',
      'Klik Tambah di Penyesuaian untuk mencatat tagihan yang tidak akan tertagih, biaya interkoneksi ke penyelenggara lain, pendapatan bukan telekomunikasi, dan pendapatan di luar panel.',
      'Pilih tahun buku, cocokkan rekap bulanan dengan pembukuan, lalu export ke Excel atau PDF.',
    ],
    notes: [
      'BHP dan USO adalah biaya ISP, jadi tidak ditambahkan ke tagihan pelanggan.',
      'Angkanya perkiraan. Cocokkan dengan pedoman dan surat tagihan Komdigi sebelum membayar.',
      'Biaya pemasangan ikut dihitung. Bila akuntan menganggapnya bukan pendapatan telekomunikasi, catat sebagai Pendapatan bukan telekomunikasi.',
      'Penghapusan tagihan tidak mengubah status tagihan. Bila tagihan itu kemudian dibayar, penyesuaiannya otomatis tidak dihitung.',
      'Export Data jenis Tagihan kini menampilkan DPP dan PPN per pelanggan.',
    ],
    related: [
      { label: 'Export Data', href: '/admin/laporan' },
      { label: 'Riwayat Transaksi', href: '/admin/keuangan' },
    ],
  },
  {
    path: '/admin/hotspot/agent/deposits',
    title: 'Deposit Agen',
    section: S.billing,
    summary: 'Transfer deposit saldo dari agen yang perlu diverifikasi.',
    steps: ['Lihat bukti transfer dan rekening tujuannya.', 'Setujui untuk menambah saldo agen, atau Tolak.'],
    notes: ['Saat deposit disetujui, notifikasi juga dikirim ke aplikasi admin (bila Firebase sudah diatur di Download Aplikasi Android).'],
    related: [{ label: 'Permintaan Top-Up', href: '/admin/topup-requests' }],
  },
  {
    path: '/admin/hotspot/rekap-voucher',
    title: 'Rekap Voucher',
    section: S.billing,
    summary: 'Rekap per batch voucher: jumlah, stok, terjual, kedaluwarsa, pendapatan, bagian admin, dan profit agen.',
    steps: ['Saring per agen atau profil.', 'Lihat rincian per hari dan pendapatan per agen, lalu Export bila perlu.'],
  },
  {
    path: '/admin/collector-settlements',
    title: 'Setoran Kolektor',
    section: S.billing,
    summary: 'Uang yang ditagih kolektor di lapangan per hari, untuk dicocokkan dengan setoran yang diterima.',
    steps: [
      'Atur rentang tanggal dan saring per kolektor, Metode bayar (Tunai atau Transfer), atau Status konfirmasi (Belum atau Sudah).',
      'Tiap baris sudah memuat pelanggan lengkap, kolektor, jumlah tagihan, dan metode bayar. Tidak perlu membuka rincian.',
      'Cocokkan total tunai dan transfer dengan uang yang disetor, lalu klik Konfirmasi pada barisnya. Untuk banyak pelanggan sekaligus, centang barisnya lalu konfirmasi sekaligus.',
      'Batal Konfirmasi bila ternyata keliru.',
      'Tagihan yang dilunasi tanpa kolektor tampil di panel tersendiri; tetapkan kolektornya agar ikut disetor.',
    ],
    notes: ['Kolektor mendapat notifikasi (lonceng, web push, dan aplikasi) saat setorannya dikonfirmasi atau ditinjau.'],
    related: [
      { label: 'Bukti Transfer Kolektor', href: '/admin/payment-proofs' },
      { label: 'Tagihan', href: '/admin/invoices' },
    ],
  },
  {
    path: '/admin/payment-proofs',
    title: 'Verifikasi Bukti Transfer',
    section: S.billing,
    summary: 'Bukti transfer yang diunggah kolektor saat pelanggan membayar lewat transfer.',
    steps: ['Buka bukti, cocokkan nominal dan invoicenya.', 'Setujui, atau Tolak dengan alasan (misalnya bukti tidak jelas atau nominal tidak sesuai).'],
  },
  {
    path: '/admin/laporan',
    title: 'Laporan & Analitik',
    section: S.billing,
    summary: 'Laporan invoice, pembayaran, pelanggan, pendapatan per paket, dan pendapatan per instalatur, siap diekspor ke Excel atau PDF.',
    steps: ['Pilih jenis laporan, rentang tanggal, status, dan Instalatur bila perlu.', 'Jenis Pendapatan per Instalatur memuat jumlah pelanggan, invoice, lunas, pendapatan, dan tertunggak tiap pemasang.', 'Klik Tampilkan Data untuk melihat ringkasan.', 'Klik Export Excel atau Export PDF.'],
  },

  // Jaringan
  {
    path: '/admin/sessions/pppoe',
    title: 'PPPoE Online',
    section: S.network,
    summary: 'Pelanggan PPPoE yang sedang online: IP, MAC, router, waktu mulai, dan uptime.',
    steps: [
      'Klik Sinkron Ulang bila daftar terasa tidak cocok dengan router.',
      'Pilih sesi lalu Kick User untuk memutus koneksi; pelanggan akan login ulang dengan pengaturan terbaru.',
    ],
    notes: ['Pelanggan yang tidak muncul di sini berarti belum login. Cek kabel/ONT, lalu uji username-nya di RadTest.'],
    related: [{ label: 'RadTest', href: '/admin/freeradius/radtest' }],
  },
  {
    path: '/admin/sessions/hotspot',
    title: 'Hotspot Aktif',
    section: S.network,
    summary: 'Voucher hotspot yang sedang terhubung, per router dan agen.',
    steps: ['Saring per router.', 'Pilih sesi lalu Putuskan untuk memaksa keluar.'],
  },
  {
    path: '/admin/network/routers',
    title: 'Router / NAS',
    section: S.network,
    summary: 'Router MikroTik yang melayani login PPPoE dan hotspot. Setiap router harus terdaftar di sini agar FreeRADIUS mau menjawabnya.',
    steps: [
      'Di MikroTik, aktifkan API (/ip service enable api) dan siapkan user dengan izin read, write, dan api.',
      'Bila server dan router tidak satu jaringan dan router tidak punya IP publik, sambungkan VPN dulu (VPN Server, lalu VPN Client).',
      'Klik Tambah Router dan isi nama. Pilih mode RADIUS Only (akun diperiksa FreeRADIUS, disarankan) atau Local Only (akun disimpan di MikroTik).',
      'Lewat VPN: centang Hubungkan via VPN Client dan pilih akunnya, IP terisi sendiri. Tanpa VPN: isi IP router, yaitu alamat yang dilihat server saat router menghubunginya.',
      'Isi Port API (bawaan 8728), username, dan password. RADIUS Secret dibuat otomatis; biarkan saja.',
      'Klik Test Koneksi, lalu simpan.',
      'Pada kartu router, klik ikon sinyal (Setup RADIUS Client). Pilih RouterOS 6.x atau 7.x, salin script, dan tempel di terminal MikroTik.',
      'Untuk PPPoE, buat PPPoE server di MikroTik bila belum ada: /interface pppoe-server server add service-name=internet interface=ether2 default-profile=salfanetradius disabled=no.',
      'Atur IP pelanggan lewat Sync ke MikroTik di Paket Layanan, lalu pasang script isolir di Isolasi > Setup MikroTik.',
    ],
    notes: [
      'Script RADIUS membuat pool pool-radius-default (10.10.10.2-10.10.10.254) dan PPP profile salfanetradius. Keduanya cadangan. Paket memakai PPP profile bernama sama dengan grupnya, yang dibuat lewat Sync ke MikroTik.',
      'Script juga membuka port 1812, 1813, dan 3799 (UDP) dari IP server. Port 3799 dipakai untuk memutus sesi dan mengganti kecepatan tanpa menunggu pelanggan login ulang.',
      'Periksa baris /radius add di script: address harus IP server yang bisa diping dari router, dan src-address harus IP yang memang terpasang di router. Sesuaikan bila berbeda.',
      'Error "unknown client" di log FreeRADIUS berarti IP yang dikirim router tidak sama dengan IP yang terdaftar di sini.',
      'Router yang ditambah langsung ke database tidak dikenali; hapus lalu tambah ulang dari halaman ini.',
      'Ikon lain di kartu: Re-sync semua pelanggan ke RADIUS (bila data tidak cocok), Pasang pemantau PPPoE (notifikasi putus dan tersambung), ubah, dan hapus.',
      'Job Monitor Router dan PPPoE memeriksa router tiap 3 menit. Router mati atau hidup lagi, dan pelanggan putus atau tersambung lagi, dikabarkan ke Telegram dan WhatsApp admin. Dengan Pasang pemantau PPPoE, kabar putus datang lebih cepat (sekitar 2 menit). Matikan di Pengaturan > Cron Jobs bila tidak diperlukan.',
      'Latitude dan longitude opsional, agar router tampil di Peta Jaringan: ketik, klik Pilih di Peta, atau Auto GPS.',
    ],
    related: [
      { label: 'VPN Client', href: '/admin/network/vpn-client' },
      { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
      { label: 'Log Langsung FreeRADIUS', href: '/admin/freeradius/logs' },
    ],
  },
  {
    path: '/admin/network/vpn-server',
    title: 'VPN Server',
    section: S.network,
    summary: 'Pusat VPN tempat router NAS tersambung bila tidak punya IP publik. Bisa memakai VPS billing ini (WireGuard atau L2TP) atau MikroTik CHR (L2TP, SSTP, PPTP).',
    steps: [
      'Pilih pusatnya. VPS billing ini punya IP publik: pakai WireGuard atau L2TP di VPS. Server billing di jaringan lokal tanpa IP publik: pakai MikroTik CHR yang punya IP publik.',
      'Memakai VPS billing: jalankan sekali lewat SSH sebagai root. WireGuard (RouterOS 7): bash /var/www/salfanet-radius/frontend/vps-install/install-wg-server.sh. L2TP (RouterOS 6): bash /var/www/salfanet-radius/frontend/vps-install/install-l2tp-server.sh. Setelah itu langsung ke VPN Client dan pilih VPS sebagai servernya.',
      'Memakai CHR: klik Tambah Server VPN, isi Host/IP, Port API, username, password, dan Subnet VPN, contoh 10.20.30.0/24.',
      'Konfigurasi Pool IP: angka terakhir IP yang dibagikan ke router, contoh mulai 10 dan akhir 254. Gateway otomatis .1 dari subnet.',
      'Klik uji koneksi, lalu Setup untuk mengaktifkan protokolnya. Bila Setup gagal, salin Script Manual dan tempel di CHR.',
      'Lanjutkan ke VPN Client untuk membuat akun tiap router.',
    ],
    notes: [
      'Subnet VPN tidak boleh sama dengan IP pelanggan, IP isolir (192.168.200.0/24), atau LAN Anda.',
      'RouterOS 6 tidak mendukung WireGuard; pakai L2TP atau SSTP. Hindari PPTP karena tidak aman.',
      'Buka port di firewall server VPN: WireGuard 51820/UDP; L2TP/IPsec 500, 4500, dan 1701/UDP.',
    ],
    related: [{ label: 'VPN Client', href: '/admin/network/vpn-client' }],
  },
  {
    path: '/admin/network/vpn-client',
    title: 'VPN Client',
    section: S.network,
    summary: 'Akun VPN untuk setiap router NAS, agar router di balik NAT bisa dijangkau billing dan FreeRADIUS.',
    steps: [
      'Pastikan VPN Server sudah siap.',
      'Klik Tambah VPN Client, pilih protokol dan servernya, lalu beri nama router. IP VPN boleh dikosongkan, sistem memilihkan.',
      'Simpan kredensial yang ditampilkan. Salin script dan tempel di terminal router NAS. Script juga membuat user API untuk panel.',
      'Cek dari router: ping gateway VPN, contoh /ping 10.200.0.1. Harus berbalas sebelum lanjut.',
      'Hanya bila memakai CHR: buat juga satu VPN Client untuk server billing, hubungkan servernya, lalu centang Jadikan sebagai RADIUS Server pada akun itu. IP-nya dipakai di RADIUS Script.',
      'Di Router / NAS, klik Tambah Router, centang Hubungkan via VPN Client, dan pilih akun ini.',
    ],
    notes: [
      'WireGuard ke VPS billing tidak perlu tanda RADIUS Server: alamat RADIUS otomatis gateway VPN (.1).',
      'L2TP ke VPS billing: periksa address di RADIUS Script. Harus gateway L2TP, contoh 10.201.0.1. Ganti sebelum ditempel bila berbeda.',
      'Mengubah IP VPN sebuah akun berarti script RADIUS router itu harus dipasang ulang.',
    ],
    related: [{ label: 'VPN Server', href: '/admin/network/vpn-server' }, { label: 'Router / NAS', href: '/admin/network/routers' }],
  },
  {
    path: '/admin/network/olts',
    title: 'OLT Management',
    section: S.network,
    summary: 'Daftar OLT (ZTE, Huawei, FiberHome, C-Data, HSGQ, V-SOL, Hioso, BDCOM, Raisecom, Dasan) beserta akses SNMP/Telnet untuk pemantauan ONU.',
    steps: [
      'Klik Tambah OLT, pilih model yang sesuai, isi IP, SNMP Community (Baca), serta username dan password OLT. Aktifkan Telnet atau SSH bila OLT memakainya.',
      'Isi koordinat agar OLT tampil di peta.',
      'Hubungkan OLT ke router uplink-nya bila dipakai untuk ping dan peta jalur.',
      'SNMP punya dua community: Baca (dipakai pemantauan) dan Tulis (opsional, untuk perintah SNMP SET yang belum dipakai fitur apa pun). Community tulis tidak ditampilkan lagi setelah disimpan; kosongkan bila tidak diubah, atau centang hapus.',
      'Tombol Test Connection memakai isian form. Saat mengubah OLT, kolom password yang dikosongkan berarti memakai password tersimpan.',
      'Pilih merek sesuai OLT. Bila ragu, pilih Otomatis: merek dikenali dari OLT-nya. Test Connection SNMP lalu menyebut merek, profil, dan jumlah ONU yang terbaca.',
      'Impor dari Excel atau CSV langsung mengaktifkan pemantauan; pastikan username dan password terisi agar login ke OLT berhasil.',
    ],
    notes: [
      'OLT baru dibuat di sini. Peta Jaringan hanya menempatkan OLT yang sudah ada.',
      'C-Data, HSGQ, dan V-SOL dibaca lewat SNMP dengan beberapa kemungkinan nomor OID, karena nomor kolom berbeda antar firmware. Belum semua teruji pada OLT sungguhan, jadi periksa hasil Test Connection dan bandingkan satu dua ONU dengan tampilan OLT.',
      'Bila Test Connection menyebut tabel ONU belum terbaca, periksa community dan versi SNMP, atau pilih merek manual.',
      'Hioso: isi username dan password OLT agar halaman web OLT dibaca (port bawaan 80, bisa diubah di isian Port Web). Halaman itu menjadi sumber utama daftar ONU karena memuat semua PON, daya, jarak, dan alasan offline; SNMP dipakai bila halaman tidak terbaca. Aktifkan Telnet untuk suhu, memori, dan CPU. OLT tetap online bila salah satu dari web, Telnet, atau SNMP menjawab. Test Connection menampilkan hasil Web dan Telnet beserta alasan bila gagal.',
      'Tab Port Map pada detail OLT: ZTE tampil sebagai diagram kartu, merek lain sebagai daftar port PON dan uplink. Klik port PON untuk melihat ONU di port itu. Tombol Baca modul optik (ZTE dan Hioso, butuh Telnet) membaca modul optik port tersebut.',
      'Reboot ONU Hioso dan ZTE memakai Telnet. Pada ZTE, ONU merek lain di-reboot dengan mematikan interface-nya sebentar. Tombol Config mengganti nama ONU ZTE dan Hioso; nama Hioso hanya huruf, angka, titik, garis bawah, dan tanda hubung.',
      'Test Connection juga menampilkan jumlah baris data per kolom. Angka 0 pada nama, serial, atau Rx berarti OLT tidak mengisi kolom itu lewat profil tersebut. Kirim tampilan itu bila ada data yang tidak muncul.',
    ],
    related: [{ label: 'OLT Monitoring', href: '/admin/olt/monitoring' }],
  },
  {
    path: '/admin/olt/monitoring',
    title: 'OLT Monitoring',
    section: S.network,
    summary: 'Kondisi setiap OLT: ONU online dan offline, suhu, CPU, memori, uptime, dan alert aktif.',
    steps: [
      'Klik Poll Semua untuk mengambil data terbaru, atau Poll Manual per OLT.',
      'Buka Detail untuk daftar ONU dan sinyalnya. Tab di halaman detail: ONU List, Port Map, Alerts, Settings, dan Logs.',
      'Di ONU List, tiap ONU menampilkan label SN / MAC, lokasi (frame/slot/port:nomor ONU), daya Rx, kualitas sinyal, jarak, dan pelanggan yang terhubung. Pada OLT Hioso, MAC adalah identitas ONU, jadi SN dan MAC sama.',
      'Klik Detail pada satu ONU untuk membuka jendela rincian. Isinya bisa digulir (scroll) di HP maupun komputer.',
      'Klik Assign untuk menghubungkan ONU dengan pelanggan, lalu Config atau Reboot bila perlu.',
    ],
    notes: [
      'Data diperbarui otomatis oleh job OLT Poll setiap 5 menit.',
      'Rincian langsung dari OLT (layanan, VLAN, profil, dan keluaran CLI) saat ini hanya tersedia untuk OLT ZTE dan butuh Telnet aktif. Untuk Hioso dan merek lain, jendela rincian menampilkan data dari polling terakhir: SN/MAC, tipe, Rx, Tx, suhu, jarak, dan waktu terakhir terlihat; jendelanya akan menjelaskan hal ini.',
      'Pada ZTE, nomor port di panel ditampilkan sesuai perintah CLI (mulai dari 1), sedangkan database menyimpannya mulai dari 0. Selisih satu itu normal.',
    ],
  },
  {
    path: '/admin/olt/alerts',
    title: 'OLT Alerts',
    section: S.network,
    summary: 'Kejadian di jaringan optik: OLT offline, suhu tinggi, ONU offline, sinyal lemah, dying gasp (listrik pelanggan padam), dan ONU tidak sah.',
    steps: [
      'Saring per tingkat (critical, warning, info) dan jenis.',
      'Dahulukan alert critical, misalnya OLT offline.',
      'Tandai Selesai setelah masalah ditangani.',
    ],
    notes: ['Dying gasp berarti ONU sempat mengirim sinyal terakhir karena listrik di rumah pelanggan padam, bukan kerusakan fiber. Beberapa ONU offline sekaligus di satu port PON biasanya menunjuk ke kabel atau perangkat di port itu.'],
    related: [{ label: 'OLT Monitoring', href: '/admin/olt/monitoring' }],
  },
  {
    path: '/admin/genieacs/devices',
    title: 'Perangkat GenieACS',
    section: S.network,
    summary: 'ONT/router pelanggan yang terhubung ke GenieACS (TR-069): status, sinyal, WiFi, dan WAN.',
    steps: [
      'Cari perangkat dengan nomor seri atau username PPPoE.',
      'Buka Detail untuk Edit WiFi (nama dan password), Refresh Parameter, atau Reboot Device. Force Sync meminta perangkat melapor saat itu juga.',
    ],
    notes: [
      'Perintah dikirim saat perangkat berkomunikasi dengan GenieACS; perangkat offline baru menjalankannya saat online.',
      'Password WiFi minimal 8 karakter dan nama WiFi maksimal 32 karakter.',
      'Mode Native ACS tidak mendukung Hapus Device, Add SSID, dan Add WAN dari panel ini. Lakukan di web Native ACS.',
      'Server ACS bisa GenieACS asli atau Native ACS (mandiri atau di dalam Salfanet NMS). Pilih di Pengaturan GenieACS (Penyedia ACS). Langkah lengkap ada di Panduan GenieACS → Native ACS.',
    ],
    related: [
      { label: 'Pengaturan GenieACS', href: '/admin/genieacs/settings' },
      { label: 'Panduan GenieACS lengkap', href: '/admin/genieacs/guide' },
    ],
  },
  {
    path: '/admin/genieacs/tasks',
    title: 'Task GenieACS',
    section: S.network,
    summary: 'Antrian perintah TR-069 ke perangkat: menunggu, selesai, atau gagal.',
    steps: ['Task gagal bisa di-retry atau dihapus.', 'Aktifkan auto-refresh untuk memantau task yang sedang berjalan.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/virtual-parameters',
    title: 'Virtual Parameters',
    section: S.network,
    summary: 'Parameter buatan sendiri yang dihitung dari data perangkat, misalnya redaman (RX power) atau username PPPoE, agar seragam di semua merek ONT.',
    steps: ['Tambah parameter dengan nama, path, dan ekspresi.', 'Pakai di Parameter Config untuk ditampilkan di daftar perangkat.'],
    notes: ['Nama virtual parameter peka huruf besar-kecil.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/parameter-config',
    title: 'Konfigurasi Tampilan Parameter',
    section: S.network,
    summary: 'Memilih parameter yang tampil di daftar dan detail perangkat, beserta urutannya. Dibuka dari Panduan GenieACS, tidak ada di sidebar.',
    steps: ['Atur label dan path parameter.', 'Seret untuk mengubah urutan, lalu Simpan Urutan.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/presets',
    title: 'Presets GenieACS',
    section: S.network,
    summary: 'Aturan kapan provision dijalankan ke perangkat (channel, bobot, dan prasyarat).',
    steps: ['Buat preset dalam format JSON. Field _id wajib.', 'Backup sebelum mengubah preset yang sudah dipakai.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/vp-scripts',
    title: 'VP Scripts',
    section: S.network,
    summary: 'Script virtual parameter yang disimpan di database lalu disinkron ke GenieACS.',
    steps: ['Cara tercepat: buka detail perangkat, pilih parameter, klik Generate VP.', 'Klik Sync All ke GenieACS setelah mengubah script.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/provisions',
    title: 'Provisions GenieACS',
    section: S.network,
    summary: 'Script yang dijalankan GenieACS ke perangkat saat preset terpenuhi.',
    steps: ['Buat provision dengan ID dan script JavaScript.', 'Hubungkan ke preset agar dijalankan.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/faults',
    title: 'Faults GenieACS',
    section: S.network,
    summary: 'Kegagalan provisioning per perangkat, untuk mencari perangkat yang tidak menerima perintah.',
    steps: ['Saring per device ID.', 'Hapus fault setelah penyebabnya diperbaiki agar perangkat dicoba lagi.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/config',
    title: 'Config GenieACS',
    section: S.network,
    summary: 'Pengaturan runtime server GenieACS (key dan value), misalnya cwmp.realm.',
    steps: ['Ubah hanya bila tahu efeknya; kesalahan di sini memengaruhi semua perangkat.', 'Catat nilai lama sebelum mengubah, supaya mudah dikembalikan.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/auto-provision',
    title: 'Auto-Provision',
    section: S.network,
    summary: 'Parameter yang diatur otomatis ke setiap perangkat saat melapor ke GenieACS, misalnya interval inform.',
    steps: ['Tambah parameter dan nilainya.', 'Script tambahan bersifat opsional dan ditambahkan di akhir provision.'],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }],
  },
  {
    path: '/admin/genieacs/settings',
    title: 'Pengaturan GenieACS',
    section: S.network,
    summary: 'Koneksi panel ke server ACS (TR-069) yang mengatur ONT pelanggan. Bisa GenieACS asli atau Native ACS.',
    steps: [
      'Pilih Penyedia ACS: GenieACS asli atau Native ACS.',
      'GenieACS asli: isi URL lengkap dengan port NBI, contoh http://192.168.1.10:7557, lalu username dan password bila NBI dilindungi.',
      'Native ACS mandiri: isi URL https://alamat-acs/nbi (bila hanya domain, /nbi ditambahkan otomatis). Username bebas, contoh radius. Password adalah kata sandi NBI dari Pengaturan Native ACS, dan NBI harus diaktifkan di sana.',
      'Native ACS di dalam Salfanet NMS: isi URL http://alamat-nms:5000/api/v1/acs/nbi. Password adalah token API NMS dengan kemampuan acs:read dan acs:write.',
      'Simpan, lalu uji koneksi. Bila berhasil, jumlah perangkat terdaftar tampil.',
    ],
    notes: [
      'Jangan buka port NBI ke internet tanpa pembatasan; lihat panduan keamanan NBI di halaman ini.',
      'Pada mode Native ACS, Preset, Provision, dan Virtual Parameter diatur di Native ACS, bukan di panel ini.',
      'Alamat yang diisi di ONT adalah alamat CWMP server ACS (GenieACS bawaannya port 7547), bukan alamat NBI di halaman ini.',
    ],
    related: [{ label: 'Panduan GenieACS', href: '/admin/genieacs/guide' }, { label: 'Perangkat GenieACS', href: '/admin/genieacs/devices' }],
  },
  {
    path: '/admin/genieacs/guide',
    title: 'Panduan GenieACS',
    section: S.network,
    summary: 'Panduan lengkap GenieACS: setup server, konfigurasi ONT, WiFi, task, virtual parameter, dan troubleshooting.',
    steps: ['Mulai dari Overview dan Setup GenieACS, lalu baca bagian yang dibutuhkan.', 'Untuk mengganti WiFi pelanggan, lihat bagian WiFi Configuration lalu kerjakan di Perangkat GenieACS.'],
    related: [{ label: 'Perangkat GenieACS', href: '/admin/genieacs/devices' }],
  },
  {
    path: '/admin/freeradius/status',
    title: 'Status & Uptime FreeRADIUS',
    section: S.network,
    summary: 'Kondisi layanan FreeRADIUS yang memeriksa login PPPoE dan hotspot: berjalan atau berhenti, uptime, dan jumlah permintaan.',
    steps: ['Pastikan status Berjalan.', 'Restart hanya bila diperlukan, misalnya setelah mengubah konfigurasi.'],
    notes: [
      'Menghentikan layanan membuat login baru gagal; sesi yang sudah online tetap jalan.',
      'Bila status Berjalan tetapi pelanggan tetap tidak bisa login, lanjut ke RadTest untuk menguji satu akun, lalu Log Langsung untuk melihat penolakannya.',
    ],
    related: [
      { label: 'RadTest', href: '/admin/freeradius/radtest' },
      { label: 'Log Langsung FreeRADIUS', href: '/admin/freeradius/logs' },
    ],
  },
  {
    path: '/admin/freeradius/config',
    title: 'Konfigurasi FreeRADIUS',
    section: S.network,
    summary: 'Mengedit file konfigurasi FreeRADIUS langsung dari panel.',
    steps: ['Buat backup config dulu di menu Backup & Restore FreeRADIUS.', 'Pilih file, ubah, Simpan Perubahan (sintaks diperiksa), lalu restart layanan.'],
    notes: ['Kesalahan di sini bisa membuat semua pelanggan gagal login. Ubah hanya bila paham FreeRADIUS.'],
    related: [{ label: 'Backup FreeRADIUS', href: '/admin/freeradius/backup' }],
  },
  {
    path: '/admin/freeradius/radtest',
    title: 'RadTest',
    section: S.network,
    summary: 'Menguji login satu username ke RADIUS tanpa router, untuk memastikan masalah ada di akun atau di jaringan.',
    steps: [
      'Isi username dan password pelanggan. Untuk voucher, isi kode voucher di keduanya, kecuali voucher memakai password berbeda.',
      'Biarkan IP NAS 127.0.0.1, port 1812, dan Shared Secret testing123. Nilai bawaan ini memang untuk uji dari server sendiri; jangan diganti dengan secret router.',
      'Jalankan. Access-Accept berarti akun benar. Access-Reject berarti username, password, atau status akun bermasalah.',
      'Atribut Balasan menunjukkan yang dikirim ke router, misalnya Mikrotik-Rate-Limit (kecepatan) dan Mikrotik-Group (nama PPP profile).',
    ],
    notes: ['Bila RadTest berhasil tetapi pelanggan tetap ditolak di router, masalahnya ada di router atau pendaftaran NAS-nya, bukan di akun. Lihat Log Langsung dan Router / NAS.'],
    related: [
      { label: 'Log Langsung FreeRADIUS', href: '/admin/freeradius/logs' },
      { label: 'Log Autentikasi', href: '/admin/freeradius/auth-log' },
      { label: 'Router / NAS', href: '/admin/network/routers' },
    ],
  },
  {
    path: '/admin/freeradius/radcheck',
    title: 'RadCheck',
    section: S.network,
    summary: 'Atribut autentikasi mentah per username di tabel RADIUS.',
    steps: ['Cari username untuk melihat atributnya.', 'Ubah lewat halaman pelanggan bila bisa; edit di sini hanya untuk kasus khusus.'],
  },
  {
    path: '/admin/freeradius/logs',
    title: 'Log Langsung FreeRADIUS',
    section: S.network,
    summary: 'Log FreeRADIUS secara langsung, untuk melihat penyebab login ditolak.',
    steps: ['Cari username atau IP router.', '"unknown client" berarti router belum terdaftar atau IP-nya tidak cocok.'],
    related: [{ label: 'Router / NAS', href: '/admin/network/routers' }],
  },
  {
    path: '/admin/freeradius/auth-log',
    title: 'Log Autentikasi',
    section: S.network,
    summary: 'Riwayat login diterima (Access-Accept) dan ditolak (Access-Reject) per username, untuk login yang diperiksa FreeRADIUS.',
    steps: [
      'Cari username pelanggan yang mengeluh tidak bisa konek.',
      'Banyak Reject biasanya berarti password di ONT berbeda dengan di billing, atau username belum ada di billing.',
    ],
    notes: [
      'Voucher hotspot dan PPPoE yang diautentikasi langsung oleh MikroTik (user hotspot atau secret PPP lokal di router) tidak tercatat di sini. Sesinya tetap terlihat di menu Sesi.',
      'Log lebih tua dari 30 hari dihapus otomatis oleh job RADIUS Auth Log Cleanup.',
    ],
  },
  {
    path: '/admin/freeradius/backup',
    title: 'Backup FreeRADIUS',
    section: S.network,
    summary: 'Arsip config FreeRADIUS untuk dipulihkan atau dipindah ke VPS lain. Hanya Super Admin.',
    steps: [
      'Klik Buat Backup sebelum mengubah konfigurasi.',
      'Restore memulihkan file konfigurasi Salfanet. Config saat ini disimpan dulu, hasilnya diperiksa, dan config lama dikembalikan bila ditolak FreeRADIUS.',
      'Untuk pindah server: unduh arsip dari VPS lama, lalu Upload & Restore di VPS baru.',
    ],
    notes: ['Saat restore, login database dan alamat API server ini tetap dipakai, bukan milik VPS asal.'],
  },
  {
    path: '/admin/ippool',
    title: 'IP Pool',
    section: S.network,
    summary: 'Daftar rentang IP di database RADIUS. Pada instalasi bawaan, IP pelanggan PPPoE dibagikan oleh IP pool di MikroTik, bukan oleh halaman ini. Halaman ini tidak wajib diisi.',
    steps: [
      'Yang perlu dilakukan sebagian besar pengguna: buka Paket Layanan, klik ikon WiFi (Sync ke MikroTik), dan isi Nama Pool, IP Range Pool, serta IP Lokal PPP. Selesai tanpa membuka halaman ini.',
      'Manfaat halaman ini pada instalasi bawaan: menyimpan rentang IP agar bisa dipilih di Sync ke MikroTik, sehingga tidak perlu mengetik ulang.',
      'Klik Create Pool. Pool Name: contoh pppoe-pool. Network: tiga angka pertama saja, contoh 10.10.20 (bukan 10.10.20.0/24 dan tanpa titik di akhir). Start 2 dan End 254 berarti 10.10.20.2 sampai 10.10.20.254.',
      'Sisakan .1 untuk gateway (IP Lokal PPP). Karena itu Start dimulai dari 2.',
      'Butuh lebih dari 253 IP: klik tanda tambah (Expand) pada pool itu, lalu isi Network berikutnya, contoh 10.10.21.',
    ],
    notes: [
      'Allocated tetap 0 walau banyak pelanggan online itu normal: IP-nya dibagikan MikroTik. Lihat IP yang dipakai di Monitoring > PPPoE Online.',
      'Map Group dan pilihan RADIUS IP Pool di Paket Layanan baru berpengaruh bila modul sqlippool dipasang sendiri di FreeRADIUS. Installer tidak memasangnya.',
      'Membuat pool di sini tidak otomatis membuatnya di MikroTik. Pool dikirim saat Sync ke MikroTik.',
      'IP pelanggan isolir diatur terpisah di Pengaturan Isolasi, dan IP pengguna hotspot berasal dari Hotspot Setup di MikroTik.',
      'Pakai IP privat dan jangan tumpang tindih antar jaringan. Contoh pembagian: pelanggan 10.10.20.0/24, isolir 192.168.200.0/24, VPN 10.200.0.0/24.',
    ],
    related: [
      { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
      { label: 'Pengaturan Isolasi', href: '/admin/settings/isolation' },
      { label: 'PPPoE Online', href: '/admin/sessions/pppoe' },
    ],
  },

  // Infrastruktur
  {
    path: '/admin/network/unified-map',
    title: 'Peta Jaringan',
    section: S.infra,
    summary: 'Satu-satunya peta jaringan: router, OLT, OTB, Joint Closure, ODC, ODP, dan pelanggan berkoordinat, dengan garis sambungan antar perangkat.',
    steps: [
      'Pakai Filter untuk memilih jenis perangkat (termasuk Router) dan status.',
      'Ganti latar peta (jalan, satelit, topografi) dan pakai Lokasi Saya saat di lapangan.',
      'Garis relasi (OLT, OTB, ODC, ODP) digambar otomatis dari data induk tiap perangkat; garis putus-putus berarti dari data, bukan kabel fiber.',
      'Data perangkat diinput di menu Infrastruktur (ODC, ODP, JC) dan OLT Management; peta hanya menampilkan. Mode Geser untuk koreksi titik.',
    ],
  },
  {
    path: '/admin/network/infrastruktur',
    title: 'Infrastruktur Jaringan',
    section: S.infra,
    summary: 'Tabel OTB, Joint Closure, ODC, dan ODP beserta port dan sambungannya.',
    steps: ['Pilih tab jenis perangkat.', 'Lihat di peta atau hapus dari tabel. Tombol Tambah membuka halaman ODC, ODP, atau Joint Closure untuk input dan pilih induknya; OTB ditempatkan lewat peta.'],
  },
  {
    path: '/admin/network/diagrams',
    title: 'Diagram Splitter',
    section: S.infra,
    summary: 'Diagram splitter per OTB, Joint Closure, ODC, dan ODP, termasuk penugasan tabung kabel ke JC.',
    steps: ['Pilih OTB atau JC untuk melihat diagramnya.', 'Tugaskan tabung ke JC beserta panjang kabelnya.'],
  },
  {
    path: '/admin/network/trace',
    title: 'Network Trace',
    section: S.infra,
    summary: 'Melacak jalur dari satu perangkat ke perangkat lain, secara logis atau per core fiber.',
    steps: ['Tab Logical Path: pilih node awal dan tujuan, lalu klik tombol lacak.', 'Tab Physical Fiber: pilih perangkat, atau isi Core ID, lalu klik Trace.'],
  },
  {
    path: '/admin/network/health',
    title: 'Dampak & Kualitas Data',
    section: S.infra,
    summary: 'Lihat pelanggan yang ikut terputus bila satu titik jaringan bermasalah, dan periksa data infrastruktur yang janggal.',
    steps: [
      'Tab Dampak gangguan: pilih jenis titik (OLT, OTB, JC, ODC, atau ODP) lalu titiknya. Daftar menampilkan ODC, ODP, dan pelanggan di bawahnya yang ikut terputus.',
      'Tiap pelanggan menampilkan status (aktif atau isolir), status dan redaman ONU, dan tautan WhatsApp untuk memberi kabar.',
      'Tab Kualitas data: daftar masalah data seperti ODP tanpa jalur hulu atau berputar, core dipakai lebih dari satu node, port ganda, ODC kelebihan ODP, koordinat kosong atau 0,0, ODP penuh, dan pelanggan di ODP tanpa GPS.',
    ],
    notes: [
      'Halaman ini hanya membaca data dan tidak mengubah apa pun. Perbaiki masalahnya di halaman infrastruktur terkait.',
      'Butuh hak akses network.view.',
    ],
    related: [{ label: 'Network Trace', href: '/admin/network/trace' }],
  },
  {
    path: '/admin/network/incidents',
    title: 'Gangguan Jaringan',
    section: S.infra,
    summary: 'Gangguan yang dibuat otomatis saat beberapa ONU di bawah satu titik (OLT, OTB, JC, ODC, atau ODP) mati bersamaan, supaya satu kabel putus ditangani sebagai satu kejadian.',
    steps: [
      'Tab Aktif berisi gangguan yang belum selesai. Pilih satu untuk melihat pelanggan terdampak dan riwayatnya.',
      'Pilih teknisi di Tugaskan ke teknisi. Tambahkan catatan bila perlu.',
      'Ubah status sesuai kondisi: Terima, Menuju lokasi, Di lokasi, lalu Selesaikan.',
      'Tab Selesai menyimpan gangguan yang sudah ditangani atau pulih sendiri.',
    ],
    notes: [
      'Gangguan dibuat bila minimal 3 ONU mati, atau semua ONU di titik itu mati (minimal 2). Pemeriksaan berjalan tiap 2 menit lewat job Gangguan Jaringan.',
      'Belum diterima dalam 10 menit: admin diberi tahu. Belum selesai dalam 3 jam: sistem mengirim pengingat.',
      'Agar terdeteksi, pelanggan harus sudah terhubung ke ONU (OLT Monitoring) dan ditempatkan di port ODP.',
    ],
    related: [{ label: 'Dampak & Kualitas Data', href: '/admin/network/health' }, { label: 'OLT Monitoring', href: '/admin/olt/monitoring' }],
  },
  {
    path: '/admin/network/loss-budget',
    title: 'Anggaran Redaman',
    section: S.infra,
    summary: 'Membandingkan sinyal (RX) yang seharusnya diterima pelanggan menurut jalur kabelnya dengan RX yang terukur di ONU.',
    steps: [
      'Cari nama atau username pelanggan yang sudah ditempatkan di ODP, lalu pilih.',
      'Bandingkan RX perhitungan dengan RX terukur. Tabel di bawahnya merinci redaman tiap kabel, splitter, dan sambungan.',
      'Lebih redam dari perhitungan: periksa konektor kotor, tekukan kabel, atau sambungan di jalur itu.',
    ],
    notes: [
      'Selisih sampai 3 dB masih dianggap sesuai. TX OLT memakai nilai asumsi, dan baris bertanda perkiraan dihitung dari nilai umum.',
      'Data jalur belum lengkap: lengkapi induk ODP dan ODC, koordinat, serta splitter.',
    ],
    related: [{ label: 'Penempatan Pelanggan ODP', href: '/admin/network/customers' }, { label: 'Infrastruktur Jaringan', href: '/admin/network/infrastruktur' }],
  },
  {
    path: '/admin/network/odcs',
    title: 'ODC',
    section: S.infra,
    summary: 'Optical Distribution Cabinet: titik bagi dari OLT ke beberapa ODP.',
    steps: [
      'Klik Add ODC, pilih OLT dan PON port, jumlah port, dan lokasinya.',
      'Atur splitter (jenis, rasio, redaman) dari bagian Splitter; konfigurasinya tersimpan.',
      'ODP dihubungkan ke ODC dari halaman ODP.',
    ],
  },
  {
    path: '/admin/network/odps',
    title: 'ODP',
    section: S.infra,
    summary: 'Optical Distribution Point: kotak tempat kabel drop pelanggan terpasang.',
    steps: [
      'Klik Tambah ODP, pilih induknya (ODC atau ODP lain), port, dan lokasi.',
      'Atur splitter ODP dari bagian Splitter; konfigurasi dan peta portnya tersimpan.',
      'Tempatkan pelanggan ke port ODP di halaman Penempatan Pelanggan ODP, agar jalur dan peta lengkap.',
    ],
    notes: ['ODP yang masih punya pelanggan atau ODP anak tidak bisa dihapus. Pindahkan dulu. Kartu ODP menampilkan jumlah pelanggannya.'],
    related: [{ label: 'Penempatan Pelanggan ODP', href: '/admin/network/customers' }],
  },
  {
    path: '/admin/network/customers',
    title: 'Penempatan Pelanggan ODP',
    section: S.infra,
    summary: 'Mencatat pelanggan terpasang di port ODP mana, beserta jarak kabel drop.',
    steps: ['Klik Penugasan Baru, pilih pelanggan, ODP, dan nomor port.', 'Isi jarak dan catatan bila ada, lalu simpan.'],
  },
  {
    path: '/admin/network/fiber-cables',
    title: 'Kabel Fiber',
    section: S.infra,
    summary: 'Kabel fiber optik dengan susunan tube dan core (12 sampai 144 core).',
    steps: ['Klik Tambah Kabel, pilih jenis dan jumlah core. Tube dan core dibuat otomatis.', 'Buka detail kabel untuk melihat tube dan core beserta statusnya.', 'Menghapus kabel ikut menghapus tube dan core-nya.'],
    notes: ['Jumlah tube dan core tidak bisa diubah setelah kabel dibuat. Hapus lalu buat ulang bila salah.'],
  },
  {
    path: '/admin/network/fiber-cores',
    title: 'Core Fiber',
    section: S.infra,
    summary: 'Status setiap core: tersedia, terpakai, dipesan, atau rusak.',
    steps: ['Saring per kabel dan status.', 'Pilih core lalu Assign, Release, Reserve, atau Tandai Rusak. Beberapa core bisa diproses sekaligus.'],
  },
  {
    path: '/admin/network/splice-points',
    title: 'Titik Splice',
    section: S.infra,
    summary: 'Sambungan antar core (fusion, mekanik, pigtail) beserta redamannya.',
    steps: ['Klik Buat Splice, pilih dua core yang disambung dan isi redaman hasil ukur.', 'Pilih perangkat tempat sambungan berada (Joint Closure, OTB, atau lainnya) dan nomor tray-nya.', 'Menghapus splice mengembalikan core ke status tersedia.'],
  },
  {
    path: '/admin/network/fiber-joint-closures',
    title: 'Joint Closure',
    section: S.infra,
    summary: 'Joint Closure (JC) tempat kabel disambung atau dicabangkan: feeder, distribusi, atau sambungan core.',
    steps: ['Klik Tambah Joint Closure, isi kode, tipe, jumlah fiber, dan lokasi.'],
  },

  // Manajemen
  {
    path: '/admin/tickets',
    title: 'Daftar Tiket',
    section: S.management,
    summary: 'Keluhan dan gangguan dari pelanggan, beserta prioritas, status, dan teknisi yang menangani.',
    steps: [
      'Angka di atas daftar menghitung tiket per status. Klik salah satunya untuk menyaring daftar.',
      'Klik Kirim ke Teknisi untuk membuat dan mengirim tiket. Isi data pelanggan, subjek, dan deskripsi.',
      'Di bagian Area dan Penerima, pilih Area gangguan bila gangguannya terpusat di satu wilayah. Area ini tampil sebagai label di tiket.',
      'Pilih penerima: Semua teknisi, Teknisi di area ini (teknisi yang area tugasnya cocok), atau Pilih teknisi untuk memilih satu per satu. Jumlah penerima tampil sebelum dikirim.',
      'Tiket yang dikirim ke teknisi tertentu hanya terlihat oleh mereka di aplikasi dan portal teknisi sampai ada yang mengklaim. Penerima mendapat WhatsApp dan notifikasi aplikasi.',
      'Di detail tiket, ubah status, prioritas, dan perkiraan perbaikan lewat panel Kelola tiket, lalu klik Simpan perubahan.',
      'Laporan awal pelanggan tampil sebagai pesan pertama di Percakapan. Foto dan PDF (maksimal 5 per balasan, 10 MB) dilampirkan lewat tombol Foto.',
      'Pilih Catatan internal di atas kotak balasan untuk pesan yang hanya dibaca admin dan teknisi. Pelanggan tidak melihatnya dan tidak diberi tahu.',
    ],
    notes: [
      'Pilihan "Teknisi di area ini" butuh area tugas yang diisi di Kelola Teknisi. Bila belum ada teknisi di area itu, pilih teknisi manual.',
      'Tiket untuk semua teknisi bisa diklaim siapa saja. Setelah satu teknisi mengklaim, teknisi lain tidak bisa mengambilnya.',
      'Status tiket hanya bisa diubah admin. Teknisi bisa mengklaim tiket dan membalas, tetapi tidak bisa mengubah statusnya (aplikasi dan portal teknisi tidak punya tombol itu, server menolak dengan 403).',
    ],
    related: [{ label: 'Kategori Tiket', href: '/admin/tickets/categories' }, { label: 'Kelola Teknisi', href: '/admin/technicians' }],
  },
  {
    path: '/admin/tickets/categories',
    title: 'Kategori Tiket',
    section: S.management,
    summary: 'Jenis keluhan yang dipilih pelanggan saat membuat tiket, misalnya Jaringan, Instalasi, atau Billing.',
    steps: ['Tambah kategori dengan nama, deskripsi, dan warna.', 'Kategori yang masih punya tiket tidak bisa dihapus.'],
  },
  {
    path: '/admin/logs/activity',
    title: 'Log Aktivitas',
    section: S.management,
    summary: 'Catatan siapa melakukan apa di panel: login, perubahan pelanggan, tagihan, pembayaran, dan pengaturan.',
    steps: ['Saring per modul atau cari username, aksi, atau IP.', 'Dipakai untuk menelusuri siapa mengubah data pelanggan, tagihan, atau pengaturan, dan kapan.'],
  },
  {
    path: '/admin/management',
    title: 'Admin & Role',
    section: S.management,
    summary: 'Akun staf kantor dan hak aksesnya: Super Admin, Keuangan, Customer Service, Marketing, dan Viewer.',
    steps: [
      'Klik Tambah User, isi username, password, dan pilih role.',
      'Klik Izin pada baris user untuk mengatur hak akses satu per satu bila role bawaan kurang pas.',
      'Isi Nomor HP bila user akan login dengan kode OTP.',
      'Bagikan alamat login portal yang tampil di halaman ini.',
    ],
    notes: [
      'Teknisi dibuat di Kelola Teknisi dan kolektor di Kelola Kolektor, bukan di sini.',
      'Menu baru tidak muncul setelah update: klik Sinkronkan izin menu baru, lalu logout dan login lagi.',
    ],
    related: [
      { label: 'Kelola Teknisi', href: '/admin/technicians' },
      { label: 'Kelola Kolektor', href: '/admin/collectors' },
    ],
  },
  {
    path: '/admin/technicians',
    title: 'Kelola Teknisi',
    section: S.management,
    summary: 'Akun teknisi lapangan. Teknisi login di portal /teknisi dengan username dan password, sama seperti kolektor.',
    steps: [
      'Klik Tambah Teknisi, isi nama, nomor HP, username, dan password (minimal 6 karakter).',
      'Bagikan alamat login teknisi yang tampil di atas daftar, beserta username dan passwordnya.',
      'Di Edit atau saat menambah, centang Area tugas perbaikan: wilayah yang menjadi bagian teknisi ini. Area diambil dari menu Area. Satu teknisi bisa punya banyak area.',
      'Pakai Edit untuk mengganti nama, email, atau password, dan Hapus untuk menghapus akun.',
    ],
    notes: [
      'Area tugas dipakai saat mengirim tiket: admin bisa memilih "Teknisi di area ini" sehingga tiket hanya sampai ke teknisi wilayah itu.',
      'Teknisi tanpa area tetap menerima tiket yang dikirim ke semua teknisi atau yang dipilih manual.',
      'Nomor HP dan username tidak bisa diubah setelah dibuat.',
      'Teknisi bertanda "Belum bisa login" dibuat sebelum login memakai username. Buka Edit, isi username dan password.',
      'Teknisi yang dinonaktifkan langsung tidak bisa membuka portal.',
    ],
  },
  {
    path: '/admin/kepegawaian/karyawan',
    title: 'Karyawan',
    section: S.management,
    summary: 'Profil kepegawaian teknisi, kolektor, dan karyawan kantor. Ini dasar untuk absensi, pelacakan lokasi, gaji, dan kasbon. Teknisi dan kolektor belum muncul di Pelacakan sebelum dibuat profilnya di sini.',
    steps: [
      'Buat akun login dulu di Kelola Teknisi, Kelola Kolektor, atau Admin & Role.',
      'Klik Tambah Karyawan, pilih akunnya, lalu isi jenis, jabatan, tanggal masuk, shift bawaan, dan atasan.',
      'Pakai Edit untuk mengubah profil. Klik tanda Aktif untuk menonaktifkan karyawan yang berhenti.',
      'Centang "Aktifkan pelacakan lokasi" bila posisi karyawan itu perlu terlihat di Pelacakan. Karyawan tetap harus menyetujuinya di aplikasi.',
      'Setelah profil dibuat, atur komponen gaji di halaman Gaji dan jadwal shift di Shift & Jadwal.',
      'Kolom Foto wajah menunjukkan apakah karyawan sudah mendaftarkan foto acuan. Klik fotonya untuk melihat; tombol Reset menghapusnya bila karyawan perlu mengambil ulang.',
    ],
    notes: [
      'Akun yang tidak muncul di pilihan Akun saat Tambah Karyawan biasanya sudah punya profil yang nonaktif. Klik "Tampilkan profil nonaktif" lalu aktifkan kembali profilnya, jangan buat yang baru.',
      'Foto wajah didaftarkan sendiri oleh karyawan lewat kamera depan di aplikasi atau web, hanya sekali. Foto ini acuan admin untuk membandingkan selfie absen secara manual. Pencocokan wajah otomatis belum ada.',
      'Profil tidak dihapus supaya riwayat tetap ada. Karyawan yang berhenti cukup dinonaktifkan; akun loginnya tidak ikut berubah.',
      'Pelacakan butuh tiga hal sekaligus: tanda Pelacakan aktif di sini, persetujuan karyawan di aplikasi teknisi atau kolektor, dan karyawan sedang absen masuk. Salah satunya kurang, posisinya tidak dikirim.',
      'Daftar orang di Pelacakan, Absensi, dan Gaji berasal dari halaman ini, bukan langsung dari Kelola Teknisi atau Kelola Kolektor. Akun di sana hanya untuk login.',
      'Melihat daftar butuh hak akses attendance.view, mengubah butuh attendance.manage. Super admin otomatis boleh keduanya.',
    ],
    related: [{ label: 'Shift & Jadwal', href: '/admin/kepegawaian/shift' }],
  },
  {
    path: '/admin/kepegawaian/shift',
    title: 'Shift & Jadwal',
    section: S.management,
    summary: 'Atur jam kerja (shift), jadwal siapa memakai shift apa pada tanggal berapa, dan titik lokasi untuk absen.',
    steps: [
      'Tab Shift: klik Tambah Shift, isi nama dan jam mulai serta selesai. Jam selesai lebih kecil dari jam mulai berarti shift berakhir keesokan harinya.',
      'Untuk teknisi yang jaga 24 jam, centang Siaga 24 jam. Satu giliran dihitung 24 jam dari jam mulai.',
      'Tab Lokasi kerja: klik Tambah lokasi, isi nama (misalnya Kantor Pusat), lalu isi latitude dan longitude. Cara termudah: berdiri di titik itu, buka halaman ini dari HP atau laptop, dan klik "Pakai lokasi saya sekarang". Atau buka titiknya di peta, klik kanan, dan salin koordinatnya.',
      'Isi Radius (10 sampai 5000 meter). Karyawan di dalam radius ini dianggap berada di lokasi. Mulai dari 100 meter lalu sesuaikan.',
      'Kembali ke tab Shift, edit shift, dan pilih Lokasi kerja. Selama shift punya lokasi kerja, radius berlaku untuk semua karyawan: absen masuk dan pulang dari luar radius ditolak.',
      'Tab Jadwal: centang karyawan, pilih shift, rentang tanggal, dan hari, lalu klik Terapkan jadwal. Pilih "Kosongkan jadwal" untuk menghapus.',
    ],
    notes: [
      'Toleransi dipakai saat absen: masuk lewat jam mulai ditambah toleransi berstatus Terlambat. Itu hanya penanda, tidak ada potongan otomatis.',
      'Shift atau lokasi yang sudah dipakai tidak bisa dihapus, hanya dinonaktifkan.',
      'Radius sebaiknya diberi ruang lebih (misalnya 100 meter) karena GPS di dalam gedung kurang akurat.',
      'Radius yang tampil di halaman ini, di aplikasi, dan yang dipakai server saat absen adalah angka yang sama, yaitu radius pada Lokasi kerja. Halaman Shift menampilkan radiusnya dalam meter.',
      'Aplikasi dan web menampilkan nama lokasi, jarak, radius, dan akurasi GPS. Tombol absen terkunci selama karyawan di luar radius, dan karyawan mendapat pemberitahuan saat baru masuk radius.',
      'Shift tanpa lokasi kerja tidak dibatasi radius, dan baris absensinya diberi penanda "tanpa lokasi kerja" supaya admin melengkapi. Beri lokasi kerja pada semua shift yang harus dibatasi.',
      'Radius melekat pada shift, bukan pada karyawan. Pastikan shift teknisi dan kolektor yang bekerja di kantor memakai lokasi kerja yang benar.',
      'Absen dengan lokasi palsu (mock location) ditolak. Akurasi GPS di atas 100 meter hanya diberi penanda untuk ditinjau. Browser tidak bisa mendeteksi lokasi palsu, jadi pemeriksaan itu hanya ada di aplikasi Android.',
      'Menjadwalkan ulang tanggal yang sudah punya jadwal akan menggantinya. Rentang maksimal 62 hari sekali terapkan.',
    ],
    related: [{ label: 'Karyawan', href: '/admin/kepegawaian/karyawan' }],
  },
  {
    path: '/admin/kepegawaian/absensi',
    title: 'Absensi',
    section: S.management,
    summary: 'Rekap absen masuk dan pulang teknisi, kolektor, dan karyawan kantor, lengkap dengan foto, lokasi, dan koreksi oleh admin.',
    steps: [
      'Pilih rentang tanggal dan jenis karyawan. Kartu di atas menghitung hadir, terlambat, izin/sakit, alpha, dan yang belum absen.',
      'Buka ikon foto atau pin lokasi pada baris untuk melihat bukti absen. Angka meter adalah jarak dari titik lokasi kerja.',
      'Bagian "Terjadwal tetapi belum absen" menampilkan orang yang punya jadwal tanpa catatan. Klik Catat untuk mengisi izin, sakit, atau alpha.',
      'Klik ikon pensil untuk mengoreksi status atau jam. Catatan wajib diisi, dan nilai sebelumnya tersimpan di log aktivitas.',
    ],
    notes: [
      'Absen dilakukan karyawan dari aplikasi teknisi atau kolektor, atau dari menu Absensi di portal web teknisi dan kolektor (selfie langsung dari kamera dan lokasi GPS). Admin bisa menambah atau mengoreksi lewat halaman ini.',
      'Selfie tidak bisa diunggah dari galeri. Karyawan juga harus sudah mendaftarkan foto wajah acuan; bandingkan keduanya di baris absensi. Foto acuan ikut tampil di sana.',
      'Absen di luar radius ditolak oleh server, jadi baris absensi tidak akan berisi absen dari luar radius. Koreksi jam atau status tetap bisa dilakukan admin di halaman ini.',
      'Aplikasi Android dan browser perlu izin kamera dan lokasi. Kamera di web hanya jalan lewat HTTPS. Bila absen gagal, cek izin itu di pengaturan.',
      'Penanda (GPS kurang akurat, tanpa lokasi kerja) hanya untuk ditinjau. Tidak ada potongan otomatis.',
      'Shift yang melewati tengah malam dicatat pada tanggal mulai giliran.',
    ],
    related: [{ label: 'Shift & Jadwal', href: '/admin/kepegawaian/shift' }, { label: 'Karyawan', href: '/admin/kepegawaian/karyawan' }],
  },
  {
    path: '/admin/kepegawaian/pelacakan',
    title: 'Pelacakan',
    section: S.management,
    summary: 'Peta posisi teknisi dan kolektor yang sedang bertugas, dengan rute per shift.',
    steps: [
      'Peta menampilkan posisi terakhir tiap orang yang sedang absen masuk. Hijau online, kuning istirahat, abu-abu tidak ada sinyal. Halaman menyegarkan diri tiap 30 detik.',
      'Klik nama di daftar atau penanda di peta untuk menampilkan rute shift ini. Titik ungu adalah titik bertanda untuk ditinjau.',
      'Untuk rute hari lain, pilih karyawan di "Rute riwayat" lalu pilih tanggalnya.',
      'Titik biru "Lokasi saya" adalah posisi perangkat Anda sendiri. Izinkan akses lokasi di peramban agar muncul. Posisi ini hanya tampil di layar Anda, tidak disimpan atau dikirim ke server.',
    ],
    notes: [
      'Pelacakan hanya berjalan saat karyawan absen masuk, sudah menyetujui pelacakan di aplikasinya, dan tidak sedang istirahat. Profil karyawan harus diberi tanda Pelacakan aktif di halaman Karyawan.',
      'Titik lokasi mentah dihapus otomatis setelah 90 hari.',
      '"Tidak ada sinyal" bisa berarti HP mati, tanpa internet, atau GPS dimatikan. Itu bukan bukti pelanggaran; hubungi orangnya dulu.',
      'Titik bertanda (lokasi palsu, loncatan) hanya untuk ditinjau. Tidak ada sanksi otomatis.',
      'Titik lokasi dikirim oleh aplikasi teknisi dan kolektor selama shift. HP yang menghemat baterai secara ketat bisa menghentikan pengiriman; matikan penghemat baterai untuk aplikasi itu.',
      'Karyawan bisa mencabut persetujuan kapan saja dari aplikasinya, dan pengiriman langsung berhenti.',
    ],
    related: [{ label: 'Absensi', href: '/admin/kepegawaian/absensi' }, { label: 'Karyawan', href: '/admin/kepegawaian/karyawan' }],
  },
  {
    path: '/admin/kepegawaian/gaji',
    title: 'Gaji',
    section: S.management,
    summary: 'Hitung gaji bulanan dari komponen tetap dan absensi, tinjau tiap slip, setujui, lalu tandai dibayar.',
    steps: [
      'Tab Komponen gaji: klik Atur pada tiap karyawan dan isi gaji pokok, tunjangan, uang makan dan transport per hari hadir, serta potongan bila dipakai.',
      'Tab Periode gaji: pilih bulan lalu Buat periode, buka periodenya, dan klik Hitung gaji. Slip dibuat dari absensi bulan itu.',
      'Klik baris karyawan untuk melihat rincian. Tambah baris manual untuk bonus, lembur, BPJS, pajak, atau koreksi.',
      'Setelah semua benar, klik Setujui. Periode terkunci. Setelah uang dibayarkan di luar aplikasi, klik Tandai dibayar.',
    ],
    notes: [
      'Semua uang bilangan bulat rupiah. Potongan alpha dan terlambat bernilai 0 secara bawaan, artinya tidak ada potongan sampai Anda mengisinya.',
      'Hari terjadwal yang belum ada catatan absennya hanya diberi tanda di slip dan tidak dipotong. Lengkapi dulu di halaman Absensi lalu hitung ulang.',
      'Hitung ulang hanya untuk periode Draf. Baris manual tetap ada, baris otomatis dibuat ulang dari data terbaru.',
      'Aplikasi ini hanya mencatat status. Tidak ada transfer uang yang dijalankan dari sini.',
      'Perubahan komponen gaji hanya memengaruhi slip yang dihitung sesudahnya; slip yang sudah disetujui tidak berubah.',
    ],
    related: [{ label: 'Absensi', href: '/admin/kepegawaian/absensi' }, { label: 'Karyawan', href: '/admin/kepegawaian/karyawan' }],
  },
  {
    path: '/admin/kepegawaian/kasbon',
    title: 'Kasbon',
    section: S.management,
    summary: 'Catat pengajuan kasbon karyawan, setujui, tandai sudah diserahkan, dan cicil lewat potongan gaji.',
    steps: [
      'Klik Ajukan kasbon, pilih karyawan, jumlah, dan lama cicilan (1 sampai 12 bulan). Pengajuan dari aplikasi karyawan juga muncul di sini.',
      'Setujui atau Tolak (alasan wajib). Setelah uang diserahkan di luar aplikasi, klik Sudah diserahkan.',
      'Cicilan dipotong otomatis di slip gaji berikutnya dan dicatat sebagai pembayaran saat periode gaji disetujui.',
      'Bila karyawan membayar tunai, klik Catat bayar. Kasbon menjadi Lunas saat sisanya 0.',
    ],
    notes: [
      'Satu karyawan hanya boleh punya satu kasbon berjalan.',
      'Potongan kasbon tidak pernah membuat gaji bersih di bawah nol. Sisanya dicicil di bulan berikutnya.',
      'Aplikasi hanya mencatat. Tidak ada uang yang bergerak dari sini.',
      'Bila kasbon berubah setelah gaji dihitung (misalnya dibayar tunai), persetujuan periode ditolak sampai Anda klik Hitung ulang.',
    ],
    related: [{ label: 'Gaji', href: '/admin/kepegawaian/gaji' }],
  },
  {
    path: '/admin/inventory',
    title: 'Stok Barang',
    section: S.management,
    summary: 'Catat barang gudang: ONT, kabel, konektor, splitter, beserta barang masuk, keluar, dan sisa stok.',
    steps: [
      'Di tab Kategori & Supplier, isi kategori dan supplier bila diperlukan.',
      'Klik Tambah barang, isi nama, kode, satuan, stok minimum, dan stok awal.',
      'Catat barang datang dengan Masuk dan barang dipakai dengan Keluar. Isi keterangan, misalnya nama pelanggan.',
      'Setelah hitung fisik, klik Sesuaikan dan isi jumlah yang benar.',
    ],
    notes: [
      'Stok tidak bisa menjadi minus.',
      'Label Menipis muncul saat stok di bawah stok minimum.',
      'Menghapus barang tidak menghapus riwayatnya. Tab Riwayat menampilkan 200 transaksi terakhir.',
      'Stok tidak otomatis tercatat di Keuangan.',
    ],
  },
  {
    path: '/admin/ppob',
    title: 'Pulsa & PPOB',
    section: S.management,
    summary: 'Jual produk prabayar Digiflazz: pulsa, paket data, token PLN, e-wallet, dan voucher game. Bisa dipakai admin, agen, dan pelanggan.',
    steps: [
      'Di tab Pengaturan, isi username dan API key Digiflazz, lalu daftarkan IP server di Digiflazz.',
      'Isi untung per transaksi, simpan, lalu klik Ambil daftar produk.',
      'Isi secret webhook yang sama dengan di Digiflazz. URL webhook: alamat web diikuti /api/digiflazz/webhook.',
      'Centang Aktifkan penjualan. Menu Pulsa & PPOB muncul di portal agen dan pelanggan.',
    ],
    notes: [
      'Agen dan pelanggan membayar dari saldo. Saldo kembali otomatis bila Digiflazz menyatakan gagal.',
      'Transaksi berstatus Diproses dicek ulang tiap 2 menit selama 3 hari. Setelah itu cek manual di Digiflazz.',
      'Penjualan oleh admin tidak otomatis tercatat di Keuangan.',
    ],
  },
  {
    path: '/admin/kepegawaian/laporan',
    title: 'Laporan Absensi',
    section: S.management,
    summary: 'Rekap absensi per karyawan dalam satu bulan: hadir, terlambat, izin, sakit, alpa, dan jam kerja. Bisa diunduh sebagai CSV.',
    steps: [
      'Pilih bulan dan, bila perlu, jenis karyawan.',
      'Baca tabel rekap. Kolom Belum tercatat adalah hari terjadwal sampai hari ini yang belum punya data absen.',
      'Klik Unduh CSV untuk dibuka di Excel atau Google Sheets.',
    ],
    notes: [
      'Belum tercatat tidak dihitung sebagai alpa. Periksa di halaman Absensi lalu catat statusnya.',
      'Kolom Ditandai berisi jumlah absen dengan penanda (lokasi palsu, di luar radius, dll) untuk ditinjau. Penanda tidak memotong gaji.',
      'Halaman ini hanya membaca data, tidak mengubah apa pun.',
    ],
    related: [{ label: 'Absensi', href: '/admin/kepegawaian/absensi' }, { label: 'Gaji', href: '/admin/kepegawaian/gaji' }],
  },
  {
    path: '/admin/collectors',
    title: 'Kelola Kolektor',
    section: S.management,
    summary: 'Akun penagih lapangan. Kolektor hanya melihat pelanggan di area dan router/NAS yang ditugaskan.',
    steps: [
      'Klik Tambah Kolektor, isi username dan password (minimal 6 karakter).',
      'Pilih area, centang router/NAS, atau keduanya. Area dan router sekaligus: hanya pelanggan di area itu pada router tersebut, sehingga satu area bisa dibagi ke beberapa kolektor per router.',
      'Bagikan alamat login kolektor beserta username dan passwordnya.',
      'Pakai Edit untuk mengganti data, area, atau password, dan Hapus untuk menghapus akun.',
      'Pantau hasil tagihan di Setoran Kolektor.',
      'Kolektor yang memasang aplikasi Android mendapat notifikasi push (lihat Download Aplikasi Android). Di portal web, notifikasi muncul di lonceng dan bisa diaktifkan lewat Aktifkan notifikasi.',
    ],
    notes: [
      'Kolektor yang sudah pernah menagih tidak bisa dihapus, agar riwayat setorannya tetap tercatat. Nonaktifkan saja.',
      'Kolektor yang dinonaktifkan langsung tidak bisa membuka portal.',
    ],
    related: [{ label: 'Setoran Kolektor', href: '/admin/collector-settlements' }],
  },
  {
    path: '/admin/asisten-ai',
    title: 'Asisten AI & Suara',
    section: S.management,
    summary: 'Bertanya tentang data dan cara pakai Salfanet Radius dengan mengetik atau berbicara. Hanya Super Admin.',
    steps: [
      'Aktifkan dan tes dulu di Integrasi AI.',
      'Tulis pertanyaan, contoh "Berapa pelanggan aktif?" atau "Cara mengatur isolir", lalu kirim.',
      'Bila suara diaktifkan, ketuk mikrofon untuk merekam, dan ikon pengeras suara untuk mendengar jawaban.',
    ],
    notes: ['Asisten hanya membaca data dan tidak mengubah apa pun. Cocokkan angka penting dengan halaman aslinya.', 'Mikrofon hanya jalan lewat HTTPS dan butuh izin di browser.'],
    related: [{ label: 'Integrasi AI', href: '/admin/settings/ai' }],
  },
  {
    path: '/admin/settings/ai',
    title: 'Integrasi AI',
    section: S.management,
    summary: 'Penyedia AI yang dipakai Asisten AI & Suara. Hanya Super Admin.',
    steps: [
      'Pilih penyedia (OpenAI, OpenRouter, Claude, Gemini, atau lainnya). Alamat API dan nama model terisi otomatis; ubah bila perlu.',
      'Isi API key dari akun penyedia itu, lalu centang Aktifkan asisten AI.',
      'Suara opsional: centang Aktifkan suara. Kosongkan alamat dan key suara untuk memakai yang sama.',
      'Klik Simpan & tes koneksi. Hasilnya harus Chat berhasil.',
    ],
    notes: [
      'Pertanyaan dan data yang dibaca dikirim ke penyedia yang Anda pilih. Password, token, dan API key tidak ikut dikirim.',
      'Pemakaian ditagih oleh penyedia AI ke akun Anda, bukan oleh Salfanet.',
    ],
    related: [{ label: 'Asisten AI & Suara', href: '/admin/asisten-ai' }],
  },
  {
    path: '/admin/settings/company',
    title: 'Perusahaan',
    section: S.management,
    summary: 'Identitas dan pengaturan dasar: nama, logo, kontak, Base URL, zona waktu, dan kapan tagihan bulanan dibuat.',
    steps: [
      'Unggah logo (maks 2 MB) dan isi nama, email, telepon, alamat.',
      'Base URL adalah alamat panel yang dipakai pelanggan, misalnya https://billing.domainanda.id. Dipakai di link bayar.',
      'Pilih zona waktu, lalu klik Simpan & Restart Services. Layanan direstart otomatis agar berlaku; halaman menunggu sampai panel kembali lalu memuat ulang sendiri, jadi tidak perlu dibuka ulang.',
      'Generate Invoice: berapa hari sebelum jatuh tempo tagihan prabayar dibuat (1 sampai 30 hari).',
      'Prefix ID Pelanggan (opsional): awalan ID pelanggan baru, contoh SF-. Pelanggan lama tidak berubah.',
      'URL Speedtest (opsional): isi alamat server speedtest Anda sendiri, misalnya OpenSpeedTest yang dipasang di jaringan Anda. Halaman Speed Test pelanggan membuka alamat ini agar hasilnya mengukur kecepatan ke server terdekat. Kosongkan untuk memakai openspeedtest.com.',
    ],
  },
  {
    path: '/admin/settings/footer',
    title: 'Footer Login',
    section: S.management,
    summary: 'Teks di bawah halaman login tiap portal: admin, pelanggan, teknisi, dan agen.',
    steps: ['Isi teks per portal, lalu simpan.'],
  },
  {
    path: '/admin/settings/promo-banner',
    title: 'Promo Banner',
    section: S.management,
    summary: 'Banner gambar yang bergantian tampil di dashboard pelanggan (web dan aplikasi).',
    steps: ['Klik Tambah Banner, unggah gambar, isi judul dan link tujuan bila ada.', 'Atur urutan dan matikan banner yang sudah lewat.'],
  },
  {
    path: '/admin/settings/database',
    title: 'Database',
    section: S.management,
    summary: 'Kesehatan database, backup, dan restore.',
    steps: [
      'Klik Backup Now untuk menyimpan salinan database saat ini. Hasilnya muncul di Backup History.',
      'Unduh backup ke komputer, atau aktifkan Telegram Auto-Backup agar tersimpan di luar server.',
      'Restore Database: pilih file backup, lalu ketik YES untuk melanjutkan. Seluruh data ditimpa isi backup.',
    ],
    notes: ['Restore tidak bisa dibatalkan. Buat backup terbaru sebelum restore.'],
    related: [{ label: 'Telegram Auto-Backup', href: '/admin/settings/telegram' }],
  },
  {
    path: '/admin/settings/security',
    title: 'Keamanan (2FA)',
    section: S.management,
    summary: 'Verifikasi dua langkah untuk akun Anda dengan aplikasi authenticator.',
    steps: [
      'Klik Set Up 2FA, lalu pindai QR code dengan Google Authenticator, Authy, atau aplikasi sejenis.',
      'Masukkan kode 6 digit dan klik Enable 2FA.',
      'Login berikutnya meminta kode dari aplikasi itu. Untuk mematikannya, klik Disable 2FA dan isi password.',
    ],
  },
  {
    path: '/admin/settings/cron',
    title: 'Cron Jobs',
    section: S.management,
    summary: 'Jadwal otomatis: buat tagihan, pengingat, isolir, sinkron sesi, polling OLT, backup Telegram, dan pembersihan log.',
    steps: [
      'Tab Status & Trigger menampilkan hasil terakhir dan jadwal berikutnya tiap job. Jalankan Sekarang menjalankannya saat itu juga.',
      'Tab Jadwal Cron: klik Edit untuk mengubah jam, memakai preset atau ekspresi cron. Reset mengembalikan jadwal bawaan.',
      'Setelah mengubah jadwal, klik Restart Cron Runner. Jadwal baru belum berlaku sebelum itu.',
      'Tab Riwayat Eksekusi berisi 50 eksekusi terakhir beserta pesan galatnya.',
    ],
    notes: [
      'Bila semua job berhenti, klik Restart Cron Runner. Bila tetap berhenti, cek proses salfanet-cron di server.',
      'Jadwal Telegram Backup diatur di Telegram Auto-Backup, bukan di sini.',
      'Auto Stop bawaannya nonaktif. Rekonsiliasi Keuangan mengisi baris Riwayat Transaksi yang hilang untuk pembayaran kolektor lama.',
    ],
  },
  {
    path: '/admin/system',
    title: 'Update Sistem',
    section: S.management,
    summary: 'Versi aplikasi, commit, dan pembaruan dari GitHub.',
    steps: [
      'Bila ada pembaruan, Super Admin melihat pop-up Update tersedia dengan daftar perubahan. Klik Update sekarang untuk memperbarui langsung dari pop-up, tanpa SSH.',
      'Pop-up bisa ditutup: Nanti menyembunyikannya sampai sesi browser berikutnya, Abaikan versi ini menyembunyikannya sampai ada versi yang lebih baru lagi.',
      'Bila ada pembaruan, buka Lihat Changelog lalu Update Sekarang.',
      'Tunggu sampai PM2 restart selesai. Bila gagal, log terakhir tampil di halaman ini.',
      'Pembaruan juga bisa dijalankan lewat SSH dengan perintah yang tertera.',
    ],
    notes: [
      'Update butuh sisa disk minimal 3 GB.',
      'Pop-up hanya muncul untuk Super Admin dan memeriksa GitHub paling sering sekali tiap 30 menit. Di halaman ini sendiri pop-up tidak ditampilkan, karena halamannya sudah memuat tombol update.',
      'Setelah update, sistem membersihkan cache build dan cadangan lama, dan tidak menyimpan salinan source, supaya disk tidak cepat penuh.',
      'Proses update berjalan lima langkah: Git pull, Prisma db push, build backend, build frontend, lalu restart PM2. Jangan menutup panel sampai selesai. Cadangkan database sebelum update besar.',
    ],
  },
  {
    path: '/admin/settings/cloudflare-tunnel',
    title: 'Cloudflare Tunnel',
    section: S.management,
    summary: 'Membuka panel ke internet lewat Cloudflare tanpa IP publik dan tanpa membuka port di router.',
    steps: [
      'Di dashboard Cloudflare Zero Trust, buat tunnel jenis Cloudflared dan salin tokennya.',
      'Di dashboard yang sama, tambah Public Hostname: subdomain Anda diarahkan ke http://localhost:8080.',
      'Di halaman ini klik Install cloudflared bila statusnya Not Installed.',
      'Isi domain (contoh billing.domainanda.id) dan Tunnel Token, biarkan Local Port 8080, lalu simpan. Base URL ikut diperbarui.',
      'Klik Install Service, lalu Start Service. Uji dengan Test Akses.',
    ],
    notes: [
      'Tunnel hanya untuk web (HTTP dan HTTPS). RADIUS dari router tetap butuh VPN atau jaringan langsung ke server.',
      'Token tunnel sama dengan kunci akses. Jangan dibagikan.',
    ],
  },
  {
    path: '/admin/download-apk',
    title: 'Download Aplikasi Android',
    section: S.management,
    summary: 'Rilis APK aplikasi native (admin, pelanggan, teknisi, kolektor, dan agen), sumber pembaruan di aplikasi, Firebase untuk notifikasi, dan build aplikasi native sendiri di server ini.',
    steps: [
      'Pilih Sumber pembaruan di aplikasi. GitHub: aplikasi yang terpasang langsung ditawari build terbaru dari rilis apk-latest, sesuai arsitektur HP, tanpa unggah. Unggahan sendiri: aplikasi menawarkan APK yang Anda unggah di sini.',
      'Untuk Unggahan sendiri, unggah APK release aplikasi. Nomor build harus lebih tinggi dan kunci tanda tangannya sama.',
      'Isi catatan rilis, centang Wajib update bila versi lama tidak boleh dipakai lagi.',
      'Build Aplikasi Native Sendiri membuat APK dengan alamat server, nama, dan logo Anda. Butuh RAM sekitar 3 sampai 4 GB dan 10 sampai 25 menit per aplikasi.',
      'Notifikasi: unggah satu google-services.json dan kunci service account Firebase. Satu file cukup untuk kelima aplikasi; tanpa Firebase aplikasi mengecek notifikasi berkala.',
    ],
    notes: [
      'APK hasil build sendiri tidak bisa menimpa APK dari GitHub karena kunci tanda tangannya berbeda; hapus aplikasi lama dulu. Cadangkan /var/data/salfanet/selfbuild/release.keystore beserta keystore.env.',
      'Pakai Unggahan sendiri bila APK Anda memakai logo, alamat server, atau kunci tanda tangan sendiri. Android menolak update bila kunci tanda tangannya berbeda dari yang terpasang.',
      'Aplikasi mengecek pembaruan saat dibuka. Pembaruan dikonfirmasi dulu oleh pengguna di layar Android.',
      'Semua aplikasi memakai nada notifikasi sendiri yang pendek (sekitar 0,7 detik), tidak mengikuti nada bawaan HP. Setelah memperbarui aplikasi, nada baru berlaku di channel notifikasi baru. Bila pengguna pernah mengubah suara notifikasi aplikasi di pengaturan Android, pilihan itu tidak terbawa ke channel baru dan bisa diatur ulang di sana.',
      'Sumber GitHub hanya bisa diubah Super Admin. Bila GitHub tidak terjangkau dari server, APK unggahan yang ditawarkan.',
    ],
  },

  // Notifikasi
  {
    path: '/admin/notifications/push',
    title: 'Push Notifikasi',
    section: S.notify,
    summary: 'Mengirim pemberitahuan ke browser dan aplikasi pelanggan, teknisi, agen, atau admin: pengumuman, tagihan, gangguan, promo, dan lainnya.',
    steps: [
      'Pilih penerima: Pelanggan, Teknisi, Agen, Admin, atau Semua. Untuk pelanggan bisa dipersempit ke yang aktif, expired, atau per area.',
      'Pilih jenis notifikasi. Template Cepat mengisi judul dan pesan otomatis.',
      'Tulis judul dan isi, periksa Preview, lalu klik Kirim Notifikasi.',
      'Tab Riwayat Broadcast menampilkan jumlah terkirim dan gagal.',
    ],
    notes: [
      'Hanya sampai ke penerima yang sudah mengizinkan notifikasi. Pelanggan Subscribe menunjukkan jumlahnya.',
      'Push ke aplikasi Android butuh Firebase yang diatur di Download Aplikasi Android.',
    ],
  },
  {
    path: '/admin/notifications',
    title: 'Notifikasi',
    section: S.notify,
    summary: 'Pemberitahuan sistem untuk admin: pembayaran masuk, pendaftaran baru, alert jaringan. Aplikasi admin juga menerimanya sebagai push.',
    steps: ['Klik notifikasi untuk membuka halamannya.', 'Tandai dibaca atau hapus yang sudah tidak perlu.'],
  },
  {
    path: '/admin/settings/whatsapp',
    title: 'WhatsApp',
    section: S.notify,
    summary: 'Provider pengirim WhatsApp, isi template pesan otomatis, jadwal pengingat tagihan, kirim pesan, dan riwayat.',
    steps: [
      'Penyedia: tambah satu penyedia. Tidak resmi: Baileys, WAHA, GOWA, MPWA, Fonnte, Wablas, Kirimi.id, GoKaChat. Resmi: WhatsApp Cloud API (Meta), 360dialog, Twilio, Qiscus, Mekari Qontak.',
      'Baileys tidak perlu layanan luar: pindai QR dari WhatsApp > Perangkat tertaut. Penyedia lain butuh API key atau token dari dashboard mereka.',
      'Template: periksa isi pesan; variabel seperti nama dan nominal terisi otomatis.',
      'Boleh memasang lebih dari satu penyedia. Bila yang pertama gagal, sistem mencoba penyedia berikutnya menurut Prioritas: 0 untuk yang utama, 1 untuk cadangan. Contoh: Baileys 0, Fonnte 1.',
      'Pengaturan Reminder: aktifkan, pilih jam kirim dan hari (H-7, H-3, H, H+1, dan seterusnya dari jatuh tempo).',
      'Kirim Pesan untuk uji kirim atau broadcast, lalu cek Riwayat. Pesan gagal punya tombol Kirim ulang.',
    ],
    notes: [
      'Bila semua penyedia gagal, admin mendapat notifikasi. Bukti bayar dan kode voucher dicoba lagi otomatis (job Kirim Ulang WhatsApp) sampai terkirim, paling lama 24 jam. Pengingat tagihan hanya dikirim sekali; yang gagal tidak diulang, kirim manual dari Riwayat.',
      'Bila penyedia tidak memberi kepastian (terlalu lama menjawab), pesan ditandai "Belum pasti terkirim" dan tidak diulang atau dialihkan ke cadangan. Cek ponsel tujuan sebelum kirim ulang.',
      'Hari pengingat ditulis sebagai angka: -7 berarti 7 hari sebelum jatuh tempo, 0 hari jatuh tempo, 3 berarti 3 hari sesudahnya.',
      'OTP login pelanggan juga diatur di Pengaturan Reminder. Nyalakan hanya bila WhatsApp sudah terkirim normal, karena tanpa itu pelanggan tidak bisa login.',
      'Kirim massal: atur jumlah pesan per batch dan jedanya supaya nomor tidak diblokir WhatsApp.',
      'QR Baileys tidak muncul: klik Restart Session, lalu buka QR Code lagi.',
      'Jadwal reminder yang sama dipakai untuk email dan notifikasi aplikasi pelanggan.',
      'Saat tagihan baru terbit (otomatis, manual, generate, atau perpanjangan oleh admin), aplikasi pelanggan juga menerima notifikasi push bila Firebase sudah diatur.',
    ],
  },
  {
    path: '/admin/settings/email',
    title: 'Email',
    section: S.notify,
    summary: 'Server SMTP untuk email ke pelanggan, dan isi template email (pendaftaran, invoice, pembayaran, voucher, gangguan).',
    steps: [
      'Tab Pengaturan SMTP: isi host, port, user, dan password. Contoh Gmail: smtp.gmail.com, port 587, dan App Password 16 karakter, bukan password akun.',
      'Aktifkan notifikasi email, simpan, lalu klik Test Email.',
      'Tab Template Email: aktifkan jenis email yang ingin dikirim dan periksa isinya.',
      'Tab Riwayat menampilkan email yang terkirim dan gagal.',
    ],
  },
  {
    path: '/admin/settings/telegram',
    title: 'Telegram Auto-Backup',
    section: S.notify,
    summary: 'Backup database otomatis ke grup Telegram sesuai jadwal, ditambah laporan kesehatan database.',
    steps: [
      'Buat bot di @BotFather, buat grup dengan Topics, dan jadikan bot admin grup.',
      'Isi Bot Token, Chat ID grup, dan Topic ID untuk Backup (dan Health bila ingin laporan kesehatan).',
      'Pilih jadwal dan jam, lalu jumlah backup yang disimpan.',
      'Klik Test Connection, lalu Test Auto Backup untuk mengirim satu backup nyata. Aktifkan dan simpan.',
    ],
    notes: [
      'Backup pertama dikirim pada jadwal berikutnya setelah pengaturan disimpan, bukan langsung. Telegram membatasi file 50 MB; backup yang lebih besar dikompres otomatis.',
      'Kartu Status Backup Otomatis menunjukkan apakah backup bisa berjalan, jadwal berikutnya, dan hasil beberapa backup terakhir beserta pesan galatnya.',
      'Backup yang gagal dicoba lagi sampai 3 kali per jadwal, berjarak minimal 10 menit.',
      'Bila galatnya soal koneksi atau timeout, api.telegram.org kemungkinan tidak terjangkau dari jaringan server (diblokir atau DNS bermasalah).',
    ],
  },
  {
    path: '/admin/settings/telegram-bot',
    title: 'Telegram Bot 2-Arah',
    section: S.notify,
    summary: 'Bot dua arah untuk tim: cek redaman ONU (/redaman) dan detail pelanggan (/cekpelanggan) langsung dari Telegram.',
    steps: [
      'Buat bot di @BotFather, tempel Bot Token, lalu nyalakan Aktifkan Bot.',
      'Isi Allowed Chat IDs, dipisah koma. Bila dikosongkan, siapa pun yang menemukan bot bisa melihat data pelanggan.',
      'Pilih perintah yang diaktifkan dan simpan.',
      'Klik Aktifkan Webhook, lalu kirim /start ke bot untuk menguji.',
    ],
    notes: [
      'Webhook Telegram butuh Base URL HTTPS yang bisa dibuka dari internet.',
      'Perintah /redaman membaca data dari server ACS, jadi Pengaturan GenieACS harus sudah berhasil.',
    ],
  },
  {
    path: '/admin/settings/isolation/templates',
    title: 'Template Notif Isolasi',
    section: S.notify,
    summary: 'Isi pesan WhatsApp, email, dan halaman yang dilihat pelanggan saat diisolir.',
    steps: ['Pilih template, ubah di editor, dan sisipkan variabel (nama, tunggakan, link bayar).', 'Cek tampilan di desktop, tablet, dan mobile sebelum menyimpan.'],
  },
];

/** The guide for a path: exact match or the longest guide path it sits under. */
export function guideFor(pathname: string): PageGuide | undefined {
  const path = pathname.split('?')[0].replace(/\/+$/, '') || '/';
  let best: PageGuide | undefined;
  for (const g of GUIDES) {
    const hit = path === g.path || (g.path !== '/admin' && path.startsWith(g.path + '/'));
    if (hit && (!best || g.path.length > best.path.length)) best = g;
  }
  return best;
}


export interface GlossaryTerm {
  term: string;
  meaning: string;
}

/** Istilah yang sering muncul di panel, dalam bahasa sehari-hari. */
export const GLOSSARY: GlossaryTerm[] = [
  { term: 'RADIUS / FreeRADIUS', meaning: 'Server yang memeriksa username dan password pelanggan saat mereka menyambung ke internet. Bila berhenti, pelanggan tidak bisa login.' },
  { term: 'NAS / Router', meaning: 'Router MikroTik yang menerima koneksi pelanggan dan bertanya ke RADIUS apakah pelanggan boleh masuk. Setiap router harus didaftarkan di Router / NAS.' },
  { term: 'IP Pool', meaning: 'Rentang alamat IP yang dibagikan ke pelanggan saat login, misalnya 10.10.20.2 sampai 10.10.20.254. Pada instalasi bawaan pool ini berada di MikroTik.' },
  { term: 'PPP profile', meaning: 'Pengaturan di MikroTik yang menentukan IP pool, gateway, dan kecepatan pelanggan PPPoE. Namanya sama dengan grup RADIUS paket.' },
  { term: 'IP Lokal PPP (local-address)', meaning: 'Alamat gateway pelanggan PPPoE, misalnya 10.10.20.1. Tidak boleh masuk ke dalam rentang IP pool.' },
  { term: 'CIDR', meaning: 'Cara menulis satu jaringan IP. Contoh 192.168.200.0/24 berarti 192.168.200.0 sampai 192.168.200.255.' },
  { term: 'RADIUS Secret', meaning: 'Kata sandi antara router dan server RADIUS. Harus sama di Router / NAS dan di MikroTik. RADIUS Script mengisinya otomatis.' },
  { term: 'CoA (port 3799)', meaning: 'Perintah dari server ke router untuk memutus sesi atau mengganti kecepatan tanpa menunggu pelanggan login ulang.' },
  { term: 'PPPoE', meaning: 'Cara pelanggan internet rumah login: satu username dan password per pelanggan, dipasang di ONT atau router mereka.' },
  { term: 'Hotspot / Voucher', meaning: 'Internet berbasis kode yang dijual per paket waktu atau kuota, dipakai di WiFi publik. Pelanggan login dengan kode voucher.' },
  { term: 'Prabayar / Pascabayar', meaning: 'Prabayar: masa aktif bertambah sejak pelanggan membayar. Pascabayar: tagihan jatuh tempo di tanggal tetap tiap bulan.' },
  { term: 'Isolir', meaning: 'Pelanggan yang menunggak tetap tersambung tetapi diarahkan ke halaman pembayaran, bukan diputus. Setelah membayar, aksesnya kembali otomatis.' },
  { term: 'Prorata', meaning: 'Hitungan sesuai hari pakai sampai tanggal tagihan. Prabayar ditagih saat mendaftar; pascabayar pada tagihan bulanan pertama.' },
  { term: 'Tagihan awal', meaning: 'Tagihan pertama pelanggan baru. Pascabayar: hanya biaya pemasangan (tanpa biaya, tidak ada). Hanya terlihat di admin dan tidak dikirim ke pelanggan.' },
  { term: 'Base URL', meaning: 'Alamat panel yang dibuka pelanggan, misalnya https://billing.domainanda.id. Dipakai di link pembayaran yang dikirim lewat WhatsApp.' },
  { term: 'OLT / ONU / ONT', meaning: 'OLT adalah perangkat pusat jaringan fiber. ONU atau ONT adalah modem fiber di rumah pelanggan. Panel memantau sinyal dan statusnya.' },
  { term: 'SN / MAC', meaning: 'Nomor identitas ONU. Beberapa merek (misalnya Hioso) memakai MAC sebagai identitas, jadi SN dan MAC bernilai sama.' },
  { term: 'Rx / Tx power', meaning: 'Kekuatan sinyal optik yang diterima dan dikirim ONU, dalam dBm. Makin mendekati 0 makin kuat; nilai yang sangat negatif berarti sinyal lemah.' },
  { term: 'ODC / ODP', meaning: 'Kotak distribusi kabel fiber di lapangan. ODC adalah titik pembagi besar, ODP titik pembagi terdekat ke pelanggan.' },
  { term: 'GenieACS / TR-069', meaning: 'Sistem untuk mengatur ONT dari jauh, misalnya mengganti nama dan password WiFi pelanggan tanpa datang ke rumahnya.' },
  { term: 'Grup Telegram Salfanet', meaning: 'Tautan di bagian bawah sidebar admin menuju grup Telegram komunitas Salfanet, tempat bertanya dan berbagi pengalaman dengan pengguna lain.' },
  { term: 'Cron Job', meaning: 'Tugas otomatis terjadwal, misalnya membuat tagihan, mengirim pengingat, mengisolir, dan backup.' },
  { term: 'Payment Gateway', meaning: 'Layanan pembayaran online (misalnya QRIS atau virtual account). Pembayaran lewat gateway melunasi tagihan otomatis.' },
];

export interface AppGuide {
  name: string;
  forWho: string;
  detail: string;
}

/** Aplikasi Android yang ikut dalam proyek. Dibuat per instalasi. */
export const APPS: AppGuide[] = [
  { name: 'Aplikasi Pelanggan', forWho: 'Pelanggan', detail: 'Cek tagihan dan bayar, kontrol WiFi, tiket dengan foto, dan notifikasi.' },
  { name: 'Aplikasi Admin', forWho: 'Staf kantor', detail: 'Pantau pelanggan dan tagihan dari HP, termasuk cetak voucher lewat printer thermal Bluetooth.' },
  { name: 'Aplikasi Teknisi', forWho: 'Teknisi lapangan', detail: 'Tiket, pendaftaran pelanggan baru (PSB), cek ONT, tugas cabut ONT, dan absensi.' },
  { name: 'Aplikasi Kolektor', forWho: 'Penagih lapangan', detail: 'Catat pembayaran pelanggan dan cetak kuitansi lewat printer thermal Bluetooth.' },
  { name: 'Aplikasi Agen', forWho: 'Agen voucher', detail: 'Isi saldo, buat dan cetak voucher, kirim voucher lewat WhatsApp, dan lihat tiket.' },
];

export const APPS_NOTE =
  'Aplikasi native dibuat untuk instalasi Anda sendiri, bukan diunduh dari toko aplikasi. Langkah build, sumber pembaruan di aplikasi, dan Firebase untuk notifikasi ada di halaman Download Aplikasi Android.';

export interface Troubleshoot {
  problem: string;
  check: string[];
  link?: GuideLink;
}

/** Masalah yang paling sering ditanyakan, dengan urutan memeriksanya. */
export const TROUBLESHOOTING: Troubleshoot[] = [
  {
    problem: 'Pelanggan tidak bisa login PPPoE atau hotspot',
    check: [
      'Buka FreeRADIUS > Status & Uptime: harus Berjalan.',
      'Uji username itu di RadTest. Bila RadTest berhasil tetapi router menolak, buka Log Langsung.',
      'Pesan "unknown client" berarti IP router belum cocok dengan yang terdaftar di Router / NAS.',
      'Pastikan RADIUS Script sudah ditempel di terminal MikroTik.',
      'PPPoE: cek /interface pppoe-server server print. Harus ada server aktif di port yang mengarah ke pelanggan.',
    ],
    link: { label: 'Status & Uptime FreeRADIUS', href: '/admin/freeradius/status' },
  },
  {
    problem: 'Pelanggan bisa login PPPoE tetapi tidak mendapat IP',
    check: [
      'Buka Paket Layanan dan klik ikon WiFi (Sync ke MikroTik) pada paketnya. Isi Nama Pool, IP Range Pool, dan IP Lokal PPP, lalu Sync.',
      'Di MikroTik cek /ppp profile print. Harus ada profile bernama sama dengan grup paket, dengan remote-address berisi nama pool.',
      'Cek /ip pool used print. Bila semua IP terpakai, tambah rentang pool di MikroTik.',
      'Mengisi halaman IP Pool saja tidak cukup; pool harus ada di MikroTik.',
    ],
    link: { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
  },
  {
    problem: 'Pelanggan mendapat IP tetapi tidak bisa internetan',
    check: [
      'Pastikan ada NAT masquerade di MikroTik untuk rentang IP pelanggan ke arah internet.',
      'Pastikan DNS terisi di PPP profile (dns-server) atau di ONT pelanggan.',
      'Bila IP-nya dari pool-isolir (bawaan 192.168.200.x), pelanggan sedang diisolir. Cek tagihannya.',
    ],
    link: { label: 'PPPoE Online', href: '/admin/sessions/pppoe' },
  },
  {
    problem: 'Kecepatan tidak berubah setelah ganti paket',
    check: [
      'Pastikan kolom RADIUS pada paket Tersinkron.',
      'Putuskan sesi pelanggan di PPPoE Online agar login ulang dengan pengaturan baru.',
      'Bila pemutusan sesi tidak bekerja, cek /radius incoming print di MikroTik: accept harus yes dan port 3799.',
    ],
    link: { label: 'Paket Layanan', href: '/admin/pppoe/profiles' },
  },
  {
    problem: 'Test Koneksi ke MikroTik gagal',
    check: [
      'Aktifkan API: /ip service enable api. Port di panel harus sama dengan port di MikroTik (bawaan 8728).',
      'Pastikan server bisa ping IP router. Bila lewat VPN, cek VPN Client tersambung.',
      'Cek firewall input MikroTik dan kolom Available From pada layanan api: IP server harus diizinkan.',
    ],
    link: { label: 'Router / NAS', href: '/admin/network/routers' },
  },
  {
    problem: 'Halaman IP Pool menampilkan Allocated 0',
    check: ['Itu normal pada instalasi bawaan. IP dibagikan oleh MikroTik, bukan oleh RADIUS. Lihat IP pelanggan di PPPoE Online.'],
    link: { label: 'IP Pool', href: '/admin/ippool' },
  },
  {
    problem: 'Link pembayaran di WhatsApp tidak bisa dibuka pelanggan',
    check: ['Periksa Base URL di Pengaturan > Perusahaan. Alamat yang salah atau masih IP lama membuat link tidak terbuka.'],
    link: { label: 'Perusahaan', href: '/admin/settings/company' },
  },
  {
    problem: 'Tagihan atau pengingat tidak terkirim',
    check: [
      'Buka Cron Jobs dan pastikan job terkait aktif dan riwayatnya tidak berisi error.',
      'Tagihan pascabayar otomatis dibuat tanggal 1; prabayar dibuat sesuai rentang hari di Pengaturan > Perusahaan.',
      'Untuk pesan WhatsApp, pastikan provider tersambung dan reminder diaktifkan di Pengaturan Reminder.',
    ],
    link: { label: 'Cron Jobs', href: '/admin/settings/cron' },
  },
  {
    problem: 'Semua jadwal otomatis berhenti',
    check: [
      'Buka Cron Jobs dan klik Restart Cron Runner.',
      'Bila tetap berhenti, periksa proses salfanet-cron di server (PM2).',
      'Bila hanya jadwal yang baru diubah yang tidak jalan, Restart Cron Runner juga memperbaikinya.',
    ],
    link: { label: 'Cron Jobs', href: '/admin/settings/cron' },
  },
  {
    problem: 'Pelanggan yang menunggak tidak diarahkan ke halaman bayar',
    check: [
      'Pastikan auto isolir aktif di Pengaturan Isolasi.',
      'Pastikan script di Isolasi > Setup MikroTik sudah ditempel ke router, dan aturannya berada di atas aturan drop lain.',
      'Pastikan IP Server di Pengaturan Isolasi bisa diping dari router. Lewat VPN, pakai IP VPN server.',
    ],
    link: { label: 'Pengaturan Isolasi', href: '/admin/settings/isolation' },
  },
  {
    problem: 'Detail ONU sedikit isinya di OLT Hioso',
    check: [
      'Rincian langsung dari OLT (layanan, VLAN, profil, CLI) baru tersedia untuk ZTE. Untuk Hioso yang tampil adalah data polling terakhir, dan jendela rincian menjelaskannya.',
    ],
    link: { label: 'OLT Monitoring', href: '/admin/olt/monitoring' },
  },
];
