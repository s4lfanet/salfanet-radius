import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

/// Golden komponen Premium Colorful untuk tiap role, terang dan gelap.
/// Baseline dibuat di CI Linux (workflow "Build Native APKs", input
/// update_goldens) agar rendering sama.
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

void main() {
  for (final role in SalfanetRole.values) {
    for (final b in Brightness.values) {
      final mode = b == Brightness.light ? 'terang' : 'gelap';
      testWidgets('premium ${role.name} $mode', (tester) async {
        tester.view.physicalSize = const Size(400, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await tester.pumpWidget(
          MaterialApp(
            debugShowCheckedModeBanner: false,
            theme: ThemeData(
              useMaterial3: true,
              brightness: b,
              colorScheme: buildSalfanetColorScheme(role, b),
              scaffoldBackgroundColor: salfanetBackground(role, b),
              extensions: buildSalfanetExtensions(role, b),
            ),
            home: MediaQuery(
              data: const MediaQueryData(size: Size(400, 640), disableAnimations: true),
              child: Scaffold(body: SingleChildScrollView(child: _sample())),
            ),
          ),
        );
        await tester.pump();
        await expectLater(find.byType(Scaffold), matchesGoldenFile('goldens/premium_${role.name}_$mode.png'));
      });
    }
  }
}
