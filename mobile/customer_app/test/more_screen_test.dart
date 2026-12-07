import 'package:customer_app/core/theme/app_theme.dart';
import 'package:customer_app/core/theme/theme_controller.dart';
import 'package:customer_app/features/auth/auth_provider.dart';
import 'package:customer_app/features/more/more_screen.dart';
import 'package:customer_app/models/customer.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

const _labels = [
  'Perpanjang Langganan',
  'Upgrade / Ganti Paket',
  'Ajukan Suspend',
  'Top Up Saldo',
  'Ajak Teman',
  'Speed Test',
  'Panduan',
  'Pembaruan Aplikasi',
  'Keluar',
];

const _customer = {
  'id': 'u1',
  'username': 'budi.santoso',
  'name': 'Budi Santoso Wiryawan',
  'phone': '081234567890',
  'status': 'active',
  'customerId': '20250117',
  'profile': {'id': 'p1', 'name': 'Fiber 30 Mbps', 'downloadSpeed': 100, 'uploadSpeed': 100, 'price': 200000},
};

Widget _app(ThemeData theme, {double scale = 1}) => MultiProvider(
      providers: [
        ChangeNotifierProvider(
          create: (_) => AuthProvider()
            ..status = AuthStatus.authenticated
            ..customer = CustomerProfile.fromJson(_customer),
        ),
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
  for (final w in [320.0, 411.0, 800.0]) {
    for (final dark in [false, true]) {
      testWidgets('semua menu pelanggan tampil (lebar $w, ${dark ? 'gelap' : 'terang'}), tanpa overflow', (t) async {
        _size(t, w);
        await t.pumpWidget(_app(dark ? AppTheme.dark() : AppTheme.light()));
        await t.pumpAndSettle();
        for (final l in _labels) {
          expect(find.text(l), findsOneWidget, reason: l);
        }
        expect(find.text('Budi Santoso Wiryawan'), findsOneWidget);
        expect(t.takeException(), isNull);
      });
    }
  }

  testWidgets('teks 2x tidak overflow', (t) async {
    _size(t, 360, 6000);
    await t.pumpWidget(_app(AppTheme.light(), scale: 2));
    await t.pumpAndSettle();
    expect(find.text('Top Up Saldo'), findsOneWidget);
    expect(t.takeException(), isNull);
  });

  testWidgets('Keluar meminta konfirmasi dan bisa dibatalkan', (t) async {
    _size(t, 411);
    await t.pumpWidget(_app(AppTheme.light()));
    await t.pumpAndSettle();
    await t.tap(find.text('Keluar'));
    await t.pumpAndSettle();
    expect(find.text('Keluar dari akun?'), findsOneWidget);
    await t.tap(find.text('Batal'));
    await t.pumpAndSettle();
    expect(find.text('Keluar dari akun?'), findsNothing);
  });
}
