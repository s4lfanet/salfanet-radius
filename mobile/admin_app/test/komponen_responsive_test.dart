// Detail, dialog, dan bottom sheet dirender pada lebar dan skala teks ekstrem dengan teks panjang;
// gagal bila ada overflow atau exception layout.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:admin_app/core/forms/field_spec.dart';
import 'package:admin_app/core/forms/form_screen.dart';
import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/core/widgets/detail.dart';
import 'package:admin_app/core/widgets/dialogs.dart';
import 'package:admin_app/core/widgets/entity_tile.dart';
import 'package:admin_app/features/auth/auth_provider.dart';
import 'package:admin_app/models/admin_user.dart';

const _panjang = 'Budi Santoso Wiryawan Kusumaningrat dari Perumahan Griya Melati Indah Blok C nomor 12';

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
  });

  Widget app(bool dark, Widget home) => ChangeNotifierProvider(create: (_) => AuthProvider()..user = AdminUser(id: '1', username: 'admin', name: 'Rina Kartika', role: 'SUPER_ADMIN'), child: MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: home));

  Future<void> atur(WidgetTester t, double w, double s) async {
    t.view.physicalSize = Size(w, 900);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    t.platformDispatcher.textScaleFactorTestValue = s;
    addTearDown(t.platformDispatcher.clearAllTestValues);
  }

  for (final w in [320.0, 360.0, 412.0, 600.0]) {
    for (final s in [1.0, 1.5, 2.0]) {
      for (final dark in [false, true]) {
        final nama = '${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}';

        testWidgets('detail Admin utuh pada $nama', (t) async {
          await atur(t, w, s);
          await t.pumpWidget(app(dark, Scaffold(
            appBar: AppBar(title: const Text('Detail Tagihan')),
            body: ListView(padding: const EdgeInsets.all(16), children: const [
              DetailHeader(icon: Icons.receipt_long_outlined, tone: Tone.warning, title: _panjang, subtitle: 'INV-2026-12-0042', status: StatusPill(label: 'Belum lunas', tone: Tone.warning), figureLabel: 'Total tagihan', figure: 'Rp 12.250.000'),
              SizedBox(height: 12),
              DetailSection(title: 'Rincian', rows: [InfoRow('Paket', 'Home 20 Mbps'), InfoRow('Dibayar oleh', 'Keuangan Rina Kartika Dewi (Kolektor area utara)'), InfoRow('Alamat', _panjang)]),
            ]),
            bottomNavigationBar: ActionBar(actions: [ActionSpec('Terima bayar', Icons.payments_outlined, () {}), ActionSpec('Hubungi pelanggan', Icons.call_outlined, () {}, kind: ActionKind.neutral)]),
          )));
          await t.pumpAndSettle();
          expect(t.takeException(), isNull);
        });

        testWidgets('dialog Admin utuh pada $nama', (t) async {
          await atur(t, w, s);
          await t.pumpWidget(app(dark, Builder(builder: (c) => Scaffold(body: Center(child: TextButton(onPressed: () => confirmAction(c, title: 'Batalkan pembayaran milik pelanggan?', message: 'Pembayaran Rp 175.000 dari $_panjang akan dibatalkan dan tagihan kembali belum lunas.', confirmLabel: 'Ya, batalkan pembayaran', destructive: true), child: const Text('buka')))))));
          await t.tap(find.text('buka'));
          await t.pumpAndSettle();
          expect(t.takeException(), isNull);
        });

        testWidgets('sheet Admin utuh pada $nama', (t) async {
          await atur(t, w, s);
          await t.pumpWidget(app(dark, Builder(builder: (c) => Scaffold(body: Center(child: TextButton(onPressed: () => showDetailSheet(c, header: const DetailHeader(icon: Icons.person_outline_rounded, tone: Tone.primary, title: _panjang, subtitle: 'siti.a', status: StatusPill(label: 'Aktif', tone: Tone.success)), sections: const [DetailSection(title: 'Kontak', rows: [InfoRow('WhatsApp', '0812 3456 7890', copyable: true), InfoRow('Alamat', _panjang)])], actions: (_) => [ActionSpec('Hubungi', Icons.call_outlined, () {}), ActionSpec('Tangguhkan layanan', Icons.pause_circle_outline_rounded, () {}, kind: ActionKind.warning)]), child: const Text('buka')))))));
          await t.tap(find.text('buka'));
          await t.pumpAndSettle();
          expect(t.takeException(), isNull);
        });

        testWidgets('form Admin utuh pada $nama', (t) async {
          await atur(t, w, s);
          await t.pumpWidget(app(dark, FormScreen(
            title: 'Tambah Pelanggan dengan Judul yang Cukup Panjang',
            fields: const [
              FieldSpec.section('Akun pelanggan baru'),
              FieldSpec('name', 'Nama lengkap pelanggan sesuai KTP', required: true, hint: _panjang),
              FieldSpec('phone', 'Nomor WhatsApp', type: FieldType.phone, required: true),
              FieldSpec('profile', 'Paket langganan', type: FieldType.select, required: true, options: [('a', 'Home 10 Mbps dengan nama paket yang sangat panjang sekali'), ('b', 'Home 20 Mbps')]),
              FieldSpec('password', 'Kata sandi', type: FieldType.password, helper: 'Minimal 6 karakter, gabungkan huruf dan angka'),
              FieldSpec('address', 'Alamat pemasangan', type: FieldType.multiline),
              FieldSpec('active', 'Aktifkan langsung setelah disimpan', type: FieldType.toggle),
              FieldSpec.note('Tagihan pertama dibuat setelah pemasangan selesai dan diverifikasi teknisi.'),
            ],
            onSubmit: (_) async {},
          )));
          await t.pumpAndSettle();
          expect(t.takeException(), isNull);
        });

      }
    }
  }
}
