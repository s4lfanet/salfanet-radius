import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/features/menu/menu_screen.dart';

const _labels = [
  'Daftar pelanggan baru',
  'Tugas cabut ONT',
  'Perangkat ONT (GenieACS)',
  'Jaringan',
  'Riwayat absen',
  'Kasbon',
  'Notifikasi',
  'Profil',
  'Pengaturan',
];

Widget _app(ThemeData theme, {double scale = 1}) => MaterialApp(
      theme: theme,
      home: MediaQuery(
        data: MediaQueryData(textScaler: TextScaler.linear(scale), size: const Size(390, 3000)),
        child: const Scaffold(body: MenuScreen()),
      ),
    );

void main() {
  for (final entry in {'terang': AppTheme.light, 'gelap': AppTheme.dark}.entries) {
    for (final w in [320.0, 411.0, 800.0]) {
      testWidgets('semua 9 menu tampil di tema ${entry.key}, lebar $w, tanpa overflow', (t) async {
        t.view.physicalSize = Size(w, 3000);
        t.view.devicePixelRatio = 1;
        addTearDown(t.view.reset);
        await t.pumpWidget(_app(entry.value));
        await t.pumpAndSettle();
        for (final l in _labels) {
          expect(find.text(l), findsOneWidget, reason: l);
        }
        expect(t.takeException(), isNull);
      });
    }
  }

  testWidgets('teks 2x tidak overflow dan semua menu tetap ada', (t) async {
    t.view.physicalSize = const Size(360, 4000);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    await t.pumpWidget(_app(AppTheme.light, scale: 2));
    await t.pumpAndSettle();
    for (final l in _labels) {
      expect(find.text(l), findsOneWidget, reason: l);
    }
    expect(t.takeException(), isNull);
  });
}
