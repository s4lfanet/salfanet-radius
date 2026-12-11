# 08 — Performa

Belum ada data profiling. DevTools membutuhkan perangkat atau emulator, dan keduanya tidak tersedia di lingkungan pengerja. Tidak ada angka benchmark yang ditulis di sini sampai pengukuran nyata dilakukan.

Kandidat yang perlu diprofil di perangkat (mode profile):

- `IntrinsicHeight` di `MenuGrid` (`menu_grid.dart:196`) dan dashboard kolektor/agen.
- Rebuild dashboard saat polling.

Perubahan tahap 1 yang berdampak performa: `FadeSlideIn` kini memakai `Transform.translate` dalam `AnimatedBuilder` (tanpa layout ulang), dan `QuickActionTile` tidak lagi menggambar bayangan blur.
