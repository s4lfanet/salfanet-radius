import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

/// Golden komposisi dashboard (hero, kartu statistik, progres, aksi cepat, chip)
/// di lebar HP sempit sampai umum dan teks diperbesar, untuk kelima role.
/// Baseline dibuat di CI Linux (workflow "Build Native APKs", input
/// update_goldens) agar rendering sama. Ini komposisi dari komponen bersama,
/// bukan tangkapan dashboard aplikasi yang memakai data API.
Widget _sample() => Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const HeroCard(
            title: 'Pendapatan bulan ini',
            value: 'Rp 12.450.000',
            caption: '38 invoice terbit',
          ),
          const SizedBox(height: 12),
          const Row(
            children: [
              Expanded(child: ColoredStatCard(icon: Icons.wifi_rounded, tone: StatTone.success, label: 'Online', value: '128', caption: 'dari 150 sesi')),
              SizedBox(width: 12),
              Expanded(child: ColoredStatCard(icon: Icons.warning_amber_rounded, tone: StatTone.danger, label: 'Jatuh tempo', value: '7')),
            ],
          ),
          const SizedBox(height: 12),
          const ProgressCard(title: 'Progres', progress: 0.64, valueText: '64%', caption: '32 dari 50 selesai', tone: StatTone.info),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: QuickActionTile(icon: Icons.add_rounded, label: 'Tambah', tone: StatTone.info, onTap: () {})),
              const SizedBox(width: 8),
              Expanded(child: QuickActionTile(icon: Icons.payments_outlined, label: 'Bayar', tone: StatTone.success, onTap: () {})),
              const SizedBox(width: 8),
              Expanded(child: QuickActionTile(icon: Icons.report_outlined, label: 'Tiket', tone: StatTone.warning, onTap: () {})),
            ],
          ),
          const SizedBox(height: 12),
          const Wrap(
            spacing: 8,
            children: [
              StatusChip(label: 'Aktif', tone: StatTone.success),
              StatusChip(label: 'Menunggu', tone: StatTone.warning),
              StatusChip(label: 'Terisolir', tone: StatTone.danger),
              StatusChip(label: 'Info', tone: StatTone.info),
              StatusChip(label: 'Offline', tone: StatTone.neutral),
            ],
          ),
        ],
      ),
    );

ThemeData _theme(SalfanetRole role, Brightness b) => ThemeData(
      useMaterial3: true,
      brightness: b,
      colorScheme: buildSalfanetColorScheme(role, b),
      scaffoldBackgroundColor: salfanetBackground(role, b),
      extensions: buildSalfanetExtensions(role, b),
    );

Future<void> _pump(WidgetTester tester, SalfanetRole role, Brightness b, Size size, double scale) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: _theme(role, b),
      home: MediaQuery(
        data: MediaQueryData(size: size, disableAnimations: true, textScaler: TextScaler.linear(scale)),
        child: Scaffold(body: SingleChildScrollView(child: _sample())),
      ),
    ),
  );
  await tester.pump();
}

void main() {
  // Golden: sempit + teks besar, dan lebar umum.
  const variants = [
    ('320_skala150', Size(320, 1500), 1.5),
    ('412_skala100', Size(412, 720), 1.0),
  ];
  for (final role in SalfanetRole.values) {
    for (final b in Brightness.values) {
      final mode = b == Brightness.light ? 'terang' : 'gelap';
      for (final (name, size, scale) in variants) {
        testWidgets('dashboard ${role.name} $mode $name', (tester) async {
          await _pump(tester, role, b, size, scale);
          expect(tester.takeException(), isNull);
          await expectLater(find.byType(Scaffold), matchesGoldenFile('goldens/dashboard_${role.name}_${mode}_$name.png'));
        });
      }
    }
  }

  // Tanpa golden: tidak overflow di 320/360/412 pada teks 1x, 1.5x, dan 2x.
  for (final role in SalfanetRole.values) {
    for (final w in [320.0, 360.0, 412.0]) {
      for (final scale in [1.0, 1.5, 2.0]) {
        testWidgets('dashboard ${role.name} ${w.toInt()}dp skala $scale tanpa overflow', (tester) async {
          await _pump(tester, role, Brightness.light, Size(w, 900), scale);
          expect(tester.takeException(), isNull);
          await _pump(tester, role, Brightness.dark, Size(w, 900), scale);
          expect(tester.takeException(), isNull);
        });
      }
    }
  }
}
