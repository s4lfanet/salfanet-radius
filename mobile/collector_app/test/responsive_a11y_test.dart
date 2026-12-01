import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:collector_app/core/theme/app_theme.dart';
import 'package:collector_app/core/widgets/entity_tile.dart';
import 'package:collector_app/core/widgets/state_views.dart';
import 'package:collector_app/core/widgets/trend_card.dart';

/// Fase 12/14: komponen inti harus tetap utuh (tanpa overflow) pada lebar
/// ponsel kecil sampai desktop dan pada skala teks besar, serta memenuhi
/// pedoman target sentuh.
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
          SectionHeader('Ringkasan pelanggan wilayah utara', action: 'Semua', onAction: () {}),
          EntityTile(
            icon: Icons.person_rounded,
            tone: Tone.primary,
            title: 'Budi Santoso Wijayakusuma Panjang Sekali',
            subtitle: 'budi.santoso · Paket Internet 50 Mbps Rumahan',
            meta: 'CUST-10248 · Kelurahan Sukamaju Kecamatan Cipayung',
            trailing: StatusPill.status('ACTIVE'),
            onTap: () {},
          ),
          TrendCard(title: 'Tren Pemasukan', subtitle: '6 bulan terakhir, dari buku kas', labels: const ['Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov'], values: const [10, 14, 9, 18, 21, 16]),
          SizedBox(height: 260, child: EmptyState(icon: Icons.inbox_outlined, message: 'Belum ada data untuk ditampilkan', hint: 'Coba ubah filter atau tarik layar untuk memuat ulang.')),
          SizedBox(height: 260, child: ErrorView(message: 'Gagal memuat data. Periksa koneksi internet Anda.', onRetry: () {})),
        ],
      );

  for (final w in widths) {
    for (final s in scales) {
      testWidgets('komponen inti utuh pada ${w.toInt()}dp dengan skala teks $s (terang)', (tester) async {
        await pumpAt(tester, content(), width: w, scale: s, theme: AppTheme.light);
        expect(tester.takeException(), isNull);
        expect(find.text('Semua'), findsOneWidget);
      });
    }
  }

  testWidgets('komponen inti utuh pada 320dp skala 2.0 (gelap)', (tester) async {
    await pumpAt(tester, content(), width: 320, scale: 2.0, theme: AppTheme.dark);
    expect(tester.takeException(), isNull);
  });

  testWidgets('semua filter status dapat dipilih tanpa scroll horizontal', (tester) async {
    String? selected;
    await pumpAt(
      tester,
      FilterChipRow(
        wrap: true,
        options: const [('all', 'Semua 123'), ('active', 'Aktif 100'), ('isolir', 'Isolir 23'), ('unpaid', 'Belum lunas 54'), ('paid', 'Lunas 69')],
        selected: 'all',
        onSelected: (value) => selected = value,
      ),
      width: 320,
      scale: 1.3,
      theme: AppTheme.light,
    );
    expect(find.byType(ChoiceChip), findsNWidgets(5));
    expect(tester.getTopLeft(find.text('Lunas 69')).dy, greaterThan(tester.getTopLeft(find.text('Semua 123')).dy));
    expect(find.byWidgetPredicate((widget) => widget is Scrollable && widget.axisDirection == AxisDirection.right), findsNothing);
    await tester.tap(find.text('Belum lunas 54'));
    expect(selected, 'unpaid');
    expect(tester.takeException(), isNull);
  });

  testWidgets('LoadingView tampil tanpa error pada 320dp', (tester) async {
    await pumpAt(tester, const SizedBox(height: 400, child: LoadingView()), width: 320, scale: 1.0, theme: AppTheme.light);
    expect(tester.takeException(), isNull);
    expect(find.byType(LoadingView), findsOneWidget);
  });

  testWidgets('baris daftar dan aksi memenuhi target sentuh Android dan berlabel', (tester) async {
    final handle = tester.ensureSemantics();
    await pumpAt(tester, content(), width: 360, scale: 1.0, theme: AppTheme.light);
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    handle.dispose();
  });
}
