@Tags(['screenshots'])
library;

// Tangkapan layar nyata untuk tinjauan UI (docs/flutter-ui-refinement/screenshots/apps).
// Hanya dijalankan oleh workflow ui-screenshots dengan --update-goldens; build biasa mengecualikan tag ini.

import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:customer_app/core/theme/app_theme.dart';
import 'package:customer_app/core/theme/theme_controller.dart';
import 'package:customer_app/features/auth/auth_provider.dart';
import 'package:customer_app/features/more/more_screen.dart';
import 'package:customer_app/models/customer.dart';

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

void main() {
  setUpAll(_loadFonts);

  for (final mode in ['terang', 'gelap']) {
    testWidgets('menu $mode', (t) async {
      _size(t, 360, 2600);
      final theme = mode == 'gelap' ? AppTheme.dark() : AppTheme.light();
      await t.pumpWidget(MultiProvider(
        providers: [
          ChangeNotifierProvider(
            create: (_) => AuthProvider()
              ..status = AuthStatus.authenticated
              ..customer = CustomerProfile.fromJson(const {
                'id': 'u1',
                'username': 'budi.santoso',
                'name': 'Budi Santoso Wiryawan',
                'phone': '081234567890',
                'status': 'active',
                'customerId': '20250117',
                'profile': {'id': 'p1', 'name': 'Fiber 30 Mbps', 'downloadSpeed': 30, 'uploadSpeed': 30, 'price': 200000},
              }),
          ),
          ChangeNotifierProvider(create: (_) => ThemeController()),
        ],
        child: MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: const MoreScreen()),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/customer_menu_$mode.png'));
    });
  }
}
