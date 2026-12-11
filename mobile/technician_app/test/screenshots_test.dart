@Tags(['screenshots'])
library;

// Tangkapan layar nyata untuk tinjauan UI (docs/flutter-ui-refinement/screenshots/apps).
// Hanya dijalankan oleh workflow ui-screenshots dengan --update-goldens; build biasa mengecualikan tag ini.

import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/core/widgets/azure.dart';
import 'package:technician_app/core/widgets/dialogs.dart';
import 'package:technician_app/features/menu/menu_screen.dart';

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
      final theme = mode == 'gelap' ? AppTheme.dark : AppTheme.light;
      await t.pumpWidget(MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: const Scaffold(body: MenuScreen())));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/technician_menu_$mode.png'));
    });
  }

  for (final mode in ['terang', 'gelap']) {
    final theme = mode == 'gelap' ? AppTheme.dark : AppTheme.light;

    testWidgets('detail $mode', (t) async {
      _size(t, 360, 900);
      await t.pumpWidget(MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: Scaffold(
        appBar: AppBar(title: const Text('Detail Tiket')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          const NoticeBox(message: 'Pelanggan minta dihubungi sebelum datang.'),
          const SizedBox(height: 12),
          SectionCard(title: 'Pelanggan', trailing: const StatusBadge('open'), children: const [
            InfoRow('Nama', 'Budi Santoso Wiryawan'),
            InfoRow('Alamat', 'Jl. Melati No. 12, RT 03/RW 04'),
            InfoRow('Keluhan', 'Internet putus sejak pagi, lampu LOS merah'),
          ]),
          const SizedBox(height: 12),
          CardTile(title: const Text('Siti Aminah'), subtitle: const Text('Pasang baru · Jl. Kenanga 7'), trailing: const StatusBadge('in_progress'), onTap: () {}),
        ]),
      )));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/technician_detail_$mode.png'));
    });

    testWidgets('dialog $mode', (t) async {
      _size(t, 360, 640);
      await t.pumpWidget(MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: Builder(builder: (c) => Scaffold(body: Center(child: TextButton(onPressed: () => confirmAction(c, title: 'Reboot perangkat?', message: 'Koneksi pelanggan putus sekitar satu sampai dua menit.', confirmLabel: 'Reboot', destructive: true), child: const Text('buka')))))));
      await t.tap(find.text('buka'));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/technician_dialog_$mode.png'));
    });
  }
}
