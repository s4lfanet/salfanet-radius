// Layar menu dirender pada lebar dan skala teks ekstrem; gagal bila ada overflow atau exception layout.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:dio/dio.dart';
import 'package:provider/provider.dart';
import 'package:collector_app/core/api/api_client.dart';
import 'package:collector_app/core/theme/app_theme.dart';
import 'package:collector_app/core/theme/theme_controller.dart';
import 'package:collector_app/features/auth/auth_provider.dart';
import 'package:collector_app/features/more/more_screen.dart';
import 'package:collector_app/models/collector_user.dart';

Future<void> _pumpAt(WidgetTester t, Widget app, double w, double scale) async {
  t.view.physicalSize = Size(w, 900);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  t.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(t.platformDispatcher.clearAllTestValues);
  await t.pumpWidget(app);
  await t.pumpAndSettle();
}

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    ApiClient.instance.initForTest(Dio().httpClientAdapter);
  });

  for (final w in [320.0, 360.0, 412.0, 600.0]) {
    for (final s in [1.0, 1.5, 2.0]) {
      for (final dark in [false, true]) {
        testWidgets('menu Kolektor utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
          await _pumpAt(t, MultiProvider(providers: [ChangeNotifierProvider(create: (_) => AuthProvider()..user = CollectorUser(id: '1', username: 'budi', name: 'Budi Penagih', scopeLabel: 'Area Utara')), ChangeNotifierProvider(create: (_) => ThemeController())], child: MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const MoreScreen())), w, s);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
