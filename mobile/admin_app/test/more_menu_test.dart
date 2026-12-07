import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/features/auth/auth_provider.dart';
import 'package:admin_app/features/more/more_menu_screen.dart';
import 'package:admin_app/models/admin_user.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

const _categories = ['Pelanggan & Layanan', 'Keuangan', 'Jaringan', 'Infrastruktur', 'Manajemen', 'Notifikasi'];

Widget _app(AdminUser user, {ThemeData? theme, double scale = 1}) {
  return ChangeNotifierProvider(
    create: (_) => AuthProvider()..user = user,
    child: MaterialApp(
      theme: theme ?? AppTheme.light,
      builder: (context, child) => MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)), child: child!),
      home: const MoreMenuScreen(),
    ),
  );
}

AdminUser _super() => AdminUser(id: '1', username: 'admin', name: 'Admin', role: 'SUPER_ADMIN');
AdminUser _limited() => AdminUser(id: '2', username: 'staf', name: 'Staf', role: 'STAFF', permissions: <String>{});

void _size(WidgetTester t, double w, [double h = 2400]) {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

void main() {
  for (final w in [320.0, 411.0, 800.0]) {
    for (final dark in [false, true]) {
      testWidgets('super admin: 6 kategori, Tagihan, Panduan tampil (lebar $w, ${dark ? 'gelap' : 'terang'}), tanpa overflow', (t) async {
        _size(t, w);
        await t.pumpWidget(_app(_super(), theme: dark ? AppTheme.dark : AppTheme.light));
        await t.pumpAndSettle();
        for (final c in _categories) {
          expect(find.text(c), findsOneWidget, reason: c);
        }
        expect(find.text('Tagihan'), findsOneWidget);
        expect(find.text('Pusat Panduan'), findsOneWidget);
        expect(find.text('Keluar'), findsOneWidget);
        expect(t.takeException(), isNull);
      });
    }
  }

  testWidgets('teks 2x tidak overflow', (t) async {
    _size(t, 360, 4000);
    await t.pumpWidget(_app(_super(), scale: 2));
    await t.pumpAndSettle();
    expect(find.text('Keuangan'), findsOneWidget);
    expect(t.takeException(), isNull);
  });

  testWidgets('filter izin: akun tanpa izin tidak melihat Keuangan, Jaringan, Tagihan', (t) async {
    _size(t, 411);
    await t.pumpWidget(_app(_limited()));
    await t.pumpAndSettle();
    expect(find.text('Keuangan'), findsNothing);
    expect(find.text('Jaringan'), findsNothing);
    expect(find.text('Tagihan'), findsNothing);
    expect(find.text('Manajemen'), findsOneWidget);
  });

  testWidgets('memilih kategori membuka submenu berkelompok, kembali ke daftar kategori', (t) async {
    _size(t, 411);
    await t.pumpWidget(_app(_super()));
    await t.pumpAndSettle();
    await t.tap(find.text('Keuangan'));
    await t.pumpAndSettle();
    expect(find.text('Pembayaran'), findsOneWidget);
    expect(find.text('Riwayat Transaksi'), findsOneWidget);
    expect(find.text('Rekening Bank'), findsOneWidget);
    await t.pageBack();
    await t.pumpAndSettle();
    expect(find.text('Jaringan'), findsOneWidget);
  });

  testWidgets('pencarian menemukan menu lintas kategori dan bisa dihapus', (t) async {
    _size(t, 411);
    await t.pumpWidget(_app(_super()));
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextField), 'cabut ONT');
    await t.pumpAndSettle();
    expect(find.text('Tugas Cabut ONT'), findsOneWidget);
    expect(find.text('Keuangan'), findsNothing);
    await t.enterText(find.byType(TextField), 'zzzxxx');
    await t.pumpAndSettle();
    expect(find.textContaining('tidak ditemukan'), findsOneWidget);
    await t.tap(find.text('Hapus pencarian'));
    await t.pumpAndSettle();
    expect(find.text('Keuangan'), findsOneWidget);
  });
}
