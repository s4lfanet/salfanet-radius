@Tags(['screenshots'])
library;

// Tangkapan layar nyata untuk tinjauan UI (docs/flutter-ui-refinement/screenshots/apps).
// Hanya dijalankan oleh workflow ui-screenshots dengan --update-goldens; build biasa mengecualikan tag ini.

import 'dart:io';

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
import 'package:admin_app/core/widgets/state_views.dart';
import 'package:admin_app/features/auth/auth_provider.dart';
import 'package:admin_app/features/more/more_menu_screen.dart';
import 'package:admin_app/models/admin_user.dart';

/// Font asli aplikasi dan ikon Material, supaya tangkapan layar terbaca (bukan kotak font uji).
Future<void> _loadFonts() async {
  final jakarta = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
  await jakarta.load();
  final root = Platform.environment['FLUTTER_ROOT'];
  final icons = File('$root/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
  if (root != null && icons.existsSync()) {
    final bytes = icons.readAsBytesSync();
    final loader = FontLoader('MaterialIcons')..addFont(Future.value(ByteData.view(bytes.buffer)));
    await loader.load();
  }
}

void _size(WidgetTester t, double w, double h) {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

Widget _listSample() => Scaffold(
      appBar: AppBar(title: const Text('Tagihan')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FilterChipRow(options: const [('unpaid', 'Belum lunas'), ('paid', 'Lunas'), ('all', 'Semua')], selected: 'unpaid', onSelected: (_) {}),
          const SizedBox(height: 8),
          EntityTile(
            icon: Icons.receipt_long_outlined,
            tone: Tone.danger,
            title: 'Budi Santoso Wiryawan',
            subtitle: 'budi.santoso · 2 tagihan',
            trailing: const AmountTrailing(amount: 'Rp 1.250.000', pill: StatusPill(label: 'Terlambat', tone: Tone.danger)),
            onTap: () {},
          ),
          EntityTile(
            icon: Icons.receipt_long_outlined,
            tone: Tone.warning,
            title: 'Siti Aminah',
            subtitle: 'siti.a · 1 tagihan',
            trailing: const AmountTrailing(amount: 'Rp 175.000', pill: StatusPill(label: 'Belum lunas', tone: Tone.warning)),
            onTap: () {},
          ),
          EntityTile(
            icon: Icons.check_circle_outline_rounded,
            tone: Tone.success,
            title: 'Andi Pratama',
            subtitle: 'andi.p · dibayar 5 Des 2026 · oleh Keuangan Rina',
            trailing: const StatusPill(label: 'Lunas', tone: Tone.success),
            onTap: () {},
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 260,
            child: DataStateView(
              loading: false,
              error: null,
              isEmpty: true,
              emptyIcon: Icons.inbox_outlined,
              emptyMessage: 'Tidak ada tagihan',
              emptyHint: 'Coba ubah filter atau kata kunci.',
              child: const SizedBox.shrink(),
            ),
          ),
        ],
      ),
    );

void main() {
  setUpAll(_loadFonts);

  for (final mode in ['terang', 'gelap']) {
    testWidgets('menu $mode', (t) async {
      _size(t, 360, 2600);
      final theme = mode == 'gelap' ? AppTheme.dark : AppTheme.light;
      await t.pumpWidget(ChangeNotifierProvider(
        create: (_) => AuthProvider()..user = AdminUser(id: '1', username: 'admin', name: 'Rina Kartika', role: 'SUPER_ADMIN'),
        child: MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: const MoreMenuScreen()),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/admin_menu_$mode.png'));
    });
  }

  for (final mode in ['terang', 'gelap']) {
    testWidgets('daftar $mode', (t) async {
      _size(t, 360, 1100);
      final theme = mode == 'gelap' ? AppTheme.dark : AppTheme.light;
      await t.pumpWidget(MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: _listSample()));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/admin_daftar_$mode.png'));
    });
  }

  ThemeData themeOf(String mode) => mode == 'gelap' ? AppTheme.dark : AppTheme.light;

  Widget authApp(String mode, Widget home) => ChangeNotifierProvider(
        create: (_) => AuthProvider()..user = AdminUser(id: '1', username: 'admin', name: 'Rina Kartika', role: 'SUPER_ADMIN'),
        child: MaterialApp(debugShowCheckedModeBanner: false, theme: themeOf(mode), home: home),
      );

  for (final mode in ['terang', 'gelap']) {
    testWidgets('form $mode', (t) async {
      _size(t, 360, 1500);
      await t.pumpWidget(authApp(
        mode,
        FormScreen(
          title: 'Tambah Pelanggan',
          fields: const [
            FieldSpec.section('Akun'),
            FieldSpec('name', 'Nama lengkap', required: true, hint: 'Contoh: Budi Santoso'),
            FieldSpec('phone', 'Nomor WhatsApp', type: FieldType.phone, required: true),
            FieldSpec('profile', 'Paket', type: FieldType.select, required: true, options: [('a', 'Home 10 Mbps'), ('b', 'Home 20 Mbps')]),
            FieldSpec('password', 'Kata sandi', type: FieldType.password, helper: 'Minimal 6 karakter'),
            FieldSpec.section('Alamat'),
            FieldSpec('address', 'Alamat pemasangan', type: FieldType.multiline),
            FieldSpec('active', 'Aktifkan langsung', type: FieldType.toggle),
            FieldSpec.note('Tagihan pertama dibuat setelah pemasangan selesai.'),
          ],
          onSubmit: (_) async {},
        ),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/admin_form_$mode.png'));
    });

    testWidgets('detail $mode', (t) async {
      _size(t, 360, 900);
      await t.pumpWidget(authApp(
        mode,
        Scaffold(
          appBar: AppBar(title: const Text('Detail Tagihan')),
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: const [
              DetailHeader(
                icon: Icons.receipt_long_outlined,
                tone: Tone.warning,
                title: 'Budi Santoso Wiryawan',
                subtitle: 'INV-2026-12-0042',
                status: StatusPill(label: 'Belum lunas', tone: Tone.warning),
                figureLabel: 'Total tagihan',
                figure: 'Rp 1.250.000',
              ),
              SizedBox(height: 12),
              DetailSection(title: 'Rincian', rows: [
                InfoRow('Paket', 'Home 20 Mbps'),
                InfoRow('Jatuh tempo', '15 Des 2026'),
                InfoRow('Dibayar oleh', 'Keuangan Rina Kartika (Kolektor)'),
              ]),
            ],
          ),
          bottomNavigationBar: ActionBar(actions: [
            ActionSpec('Tandai lunas', Icons.check_rounded, () {}),
            ActionSpec('Hapus', Icons.delete_outline_rounded, () {}, kind: ActionKind.danger),
          ]),
        ),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/admin_detail_$mode.png'));
    });

    testWidgets('dialog $mode', (t) async {
      _size(t, 360, 640);
      await t.pumpWidget(authApp(mode, Builder(builder: (c) => Scaffold(body: Center(child: TextButton(onPressed: () => confirmAction(c, title: 'Hapus pelanggan?', message: 'Data pelanggan Budi Santoso akan dihapus dan tidak bisa dikembalikan.', confirmLabel: 'Hapus', destructive: true), child: const Text('buka')))))));
      await t.tap(find.text('buka'));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/admin_dialog_$mode.png'));
    });

    testWidgets('sheet $mode', (t) async {
      _size(t, 360, 740);
      await t.pumpWidget(authApp(mode, Builder(builder: (c) => Scaffold(body: Center(child: TextButton(onPressed: () => showDetailSheet(c, header: const DetailHeader(icon: Icons.person_outline_rounded, tone: Tone.primary, title: 'Siti Aminah', subtitle: 'siti.a', status: StatusPill(label: 'Aktif', tone: Tone.success)), sections: const [DetailSection(title: 'Kontak', rows: [InfoRow('WhatsApp', '0812 3456 7890', copyable: true), InfoRow('Alamat', 'Jl. Melati No. 12, RT 03/RW 04')])], actions: (_) => [ActionSpec('Hubungi', Icons.call_outlined, () {}), ActionSpec('Suspend', Icons.pause_circle_outline_rounded, () {}, kind: ActionKind.warning)]), child: const Text('buka')))))));
      await t.tap(find.text('buka'));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/admin_sheet_$mode.png'));
    });
  }
}
