import 'package:collector_app/core/api/api_client.dart';
import 'package:collector_app/core/theme/app_theme.dart';
import 'package:collector_app/core/theme/theme_controller.dart';
import 'package:collector_app/features/auth/auth_provider.dart';
import 'package:collector_app/features/more/more_screen.dart';
import 'package:collector_app/models/collector_user.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

const _labels = [
  'Absensi',
  'Setoran Saya',
  'Pelanggan Terisolir',
  'Koleksi Saya',
  'Bukti Transfer',
  'Cabut ONT',
  'Notifikasi',
  'Berjalan di latar belakang',
  'Cabut persetujuan pelacakan',
  'Pembaruan Aplikasi',
  'Server',
  'Tema',
  'Keluar',
];

Widget _app(ThemeData theme, {double scale = 1}) => MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()..user = CollectorUser(id: '1', username: 'budi', name: 'Budi Penagih', scopeLabel: 'Area Utara')),
        ChangeNotifierProvider(create: (_) => ThemeController()),
      ],
      child: MaterialApp(
        theme: theme,
        builder: (context, child) => MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)), child: child!),
        home: const MoreScreen(),
      ),
    );

void _size(WidgetTester t, double w, [double h = 3000]) {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

void main() {
  setUpAll(() => ApiClient.instance.initForTest(Dio().httpClientAdapter));

  for (final w in [320.0, 411.0, 800.0]) {
    for (final dark in [false, true]) {
      testWidgets('semua menu kolektor tampil (lebar $w, ${dark ? 'gelap' : 'terang'}), tanpa overflow', (t) async {
        _size(t, w);
        await t.pumpWidget(_app(dark ? AppTheme.dark : AppTheme.light));
        await t.pumpAndSettle();
        for (final l in _labels) {
          expect(find.text(l), findsOneWidget, reason: l);
        }
        expect(t.takeException(), isNull);
      });
    }
  }

  testWidgets('teks 2x tidak overflow', (t) async {
    _size(t, 360, 6000);
    await t.pumpWidget(_app(AppTheme.light, scale: 2));
    await t.pumpAndSettle();
    expect(find.text('Setoran Saya'), findsOneWidget);
    expect(t.takeException(), isNull);
  });

  testWidgets('pencarian menyaring menu dan menampilkan keadaan kosong', (t) async {
    _size(t, 411);
    await t.pumpWidget(_app(AppTheme.light));
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextField), 'bukti');
    await t.pumpAndSettle();
    expect(find.text('Bukti Transfer'), findsOneWidget);
    expect(find.text('Setoran Saya'), findsNothing);
    await t.enterText(find.byType(TextField), 'zzzxxx');
    await t.pumpAndSettle();
    expect(find.textContaining('tidak ditemukan'), findsOneWidget);
  });

  testWidgets('Tema membuka pilihan tema, Keluar meminta konfirmasi', (t) async {
    _size(t, 411);
    await t.pumpWidget(_app(AppTheme.light));
    await t.pumpAndSettle();
    await t.tap(find.text('Tema'));
    await t.pumpAndSettle();
    expect(find.text('Ikuti sistem'), findsOneWidget);
    expect(find.text('Gelap'), findsOneWidget);
    await t.tapAt(const Offset(10, 10));
    await t.pumpAndSettle();
    await t.tap(find.text('Keluar'));
    await t.pumpAndSettle();
    expect(find.text('Keluar?'), findsOneWidget);
  });
}
