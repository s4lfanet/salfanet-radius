import 'package:agent_app/core/api/api_client.dart';
import 'package:agent_app/core/theme/app_theme.dart';
import 'package:agent_app/core/theme/theme_controller.dart';
import 'package:agent_app/features/auth/auth_provider.dart';
import 'package:agent_app/features/more/more_screen.dart';
import 'package:agent_app/models/agent_user.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

const _labels = ['Tiket Bantuan', 'Notifikasi', 'Pembaruan Aplikasi', 'Server', 'Tema', 'Keluar'];

Widget _app(ThemeData theme, {double scale = 1}) => MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()..user = AgentUser(id: '1', name: 'Agen Sukamaju', phone: '0812')),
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
  // init() menyiapkan klien HTTP sebelum membaca penyimpanan; di host tes
  // pembacaan penyimpanan gagal, tetapi alamat server sudah tersedia.
  setUpAll(() async {
    try {
      await ApiClient.instance.init();
    } catch (_) {}
  });

  for (final w in [320.0, 411.0, 800.0]) {
    for (final dark in [false, true]) {
      testWidgets('semua menu agen tampil (lebar $w, ${dark ? 'gelap' : 'terang'}), tanpa overflow', (t) async {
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
    _size(t, 360, 5000);
    await t.pumpWidget(_app(AppTheme.light, scale: 2));
    await t.pumpAndSettle();
    expect(find.text('Tiket Bantuan'), findsOneWidget);
    expect(t.takeException(), isNull);
  });

  testWidgets('Tema membuka pilihan tema, Keluar meminta konfirmasi', (t) async {
    _size(t, 411);
    await t.pumpWidget(_app(AppTheme.light));
    await t.pumpAndSettle();
    await t.tap(find.text('Tema'));
    await t.pumpAndSettle();
    expect(find.text('Terang'), findsOneWidget);
    await t.tapAt(const Offset(10, 10));
    await t.pumpAndSettle();
    await t.tap(find.text('Keluar'));
    await t.pumpAndSettle();
    expect(find.text('Keluar?'), findsOneWidget);
  });
}
