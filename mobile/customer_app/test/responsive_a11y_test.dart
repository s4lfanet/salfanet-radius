import 'package:customer_app/core/theme/app_theme.dart';
import 'package:customer_app/core/theme/feature_colors.dart';
import 'package:customer_app/core/widgets/state_views.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Fase 12/14: komponen status customer harus utuh pada lebar 320–1280dp dan
/// skala teks sampai 2.0, di tema terang dan gelap.
void main() {
  const widths = [320.0, 360.0, 412.0, 600.0, 840.0, 1280.0];
  const scales = [1.0, 1.3, 2.0];

  Future<void> pumpAt(WidgetTester t, Widget child, {required double width, required double scale, required ThemeData theme}) async {
    t.view.physicalSize = Size(width, 1000);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    await t.pumpWidget(
      MaterialApp(
        theme: theme,
        builder: (context, ch) => MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)), child: ch!),
        home: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    );
    await t.pump();
  }

  Widget content() => Column(
        children: [
          const SizedBox(
            height: 300,
            child: Center(
              child: AppEmptyState(
                icon: Icons.receipt_long_rounded,
                accent: FeatureColors.invoice,
                title: 'Belum ada tagihan',
                message: 'Tagihan bulanan akan muncul di sini setelah diterbitkan oleh admin.',
              ),
            ),
          ),
          SizedBox(height: 260, child: Center(child: AppErrorState(message: 'Gagal memuat data. Periksa koneksi internet Anda.', onRetry: () {}))),
          const SizedBox(height: 160, child: Center(child: AppLoadingState(label: 'Memuat data akun...'))),
          const Padding(
            padding: EdgeInsets.all(16),
            child: StatBlock(label: 'Sisa masa aktif', value: '23 hari'),
          ),
        ],
      );

  for (final w in widths) {
    for (final s in scales) {
      testWidgets('komponen status utuh pada ${w.toInt()}dp dengan skala teks $s (terang)', (tester) async {
        await pumpAt(tester, content(), width: w, scale: s, theme: AppTheme.light());
        expect(tester.takeException(), isNull);
        expect(find.text('Belum ada tagihan'), findsOneWidget);
      });
    }
  }

  testWidgets('komponen status utuh pada 320dp skala 2.0 (gelap)', (tester) async {
    await pumpAt(tester, content(), width: 320, scale: 2.0, theme: AppTheme.dark());
    expect(tester.takeException(), isNull);
  });

  testWidgets('tombol coba lagi memenuhi target sentuh Android dan berlabel', (tester) async {
    final handle = tester.ensureSemantics();
    await pumpAt(tester, content(), width: 360, scale: 1.0, theme: AppTheme.light());
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    handle.dispose();
  });
}
