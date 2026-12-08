import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

double _contrast(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la > lb ? la : lb;
  final lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

ThemeData _theme(SalfanetRole role, Brightness b) => ThemeData(
      useMaterial3: true,
      brightness: b,
      colorScheme: buildSalfanetColorScheme(role, b),
      extensions: buildSalfanetExtensions(role, b),
    );

Widget _host(Widget child, {Brightness b = Brightness.light, double width = 360, double textScale = 1}) => MaterialApp(
      theme: _theme(SalfanetRole.admin, b),
      home: MediaQuery(
        data: MediaQueryData(size: Size(width, 800), textScaler: TextScaler.linear(textScale)),
        child: Scaffold(body: Center(child: SizedBox(width: width, child: child))),
      ),
    );

void main() {
  group('token', () {
    test('teks dan wadah lulus kontras 4,5:1 untuk semua role dan mode', () {
      for (final role in SalfanetRole.values) {
        for (final b in Brightness.values) {
          final cs = buildSalfanetColorScheme(role, b);
          final t = RoleColorTokens.of(role);
          final name = '${role.name}/${b.name}';
          expect(_contrast(cs.onSurface, cs.surface), greaterThanOrEqualTo(4.5), reason: 'onSurface $name');
          expect(_contrast(cs.onSurfaceVariant, cs.surface), greaterThanOrEqualTo(4.5), reason: 'muted $name');
          expect(_contrast(cs.onSurfaceVariant, cs.surfaceContainerHighest), greaterThanOrEqualTo(4.5), reason: 'muted/highest $name');
          expect(_contrast(cs.onPrimary, cs.primary), greaterThanOrEqualTo(4.5), reason: 'onPrimary $name');
          expect(_contrast(cs.onPrimaryContainer, cs.primaryContainer), greaterThanOrEqualTo(4.5), reason: 'container $name');
          expect(_contrast(cs.onSurface, salfanetBackground(role, b)), greaterThanOrEqualTo(4.5), reason: 'background $name');
          final brand = SalfanetBrand.forRole(role, b);
          expect(_contrast(brand.heroForeground, brand.heroStart), greaterThanOrEqualTo(4.5), reason: 'hero start $name');
          expect(_contrast(brand.heroForeground, brand.heroEnd), greaterThanOrEqualTo(4.5), reason: 'hero end $name');
          expect(t.primary(b), cs.primary);
        }
      }
    });

    test('pasangan semantik lulus kontras 4,5:1', () {
      for (final b in Brightness.values) {
        final s = SemanticColors.of(b);
        for (final p in [s.success, s.warning, s.danger, s.info, s.neutral]) {
          expect(_contrast(p.onContainer, p.container), greaterThanOrEqualTo(4.5));
          expect(_contrast(p.fg, p.container), greaterThanOrEqualTo(4.5));
        }
      }
    });

    test('lapisan surface tidak disamakan', () {
      for (final b in Brightness.values) {
        final cs = buildSalfanetColorScheme(SalfanetRole.admin, b);
        final layers = {cs.surfaceContainerLow, cs.surfaceContainer, cs.surfaceContainerHigh, cs.surfaceContainerHighest};
        expect(layers.length, 4);
      }
    });

    test('warna merek sesuai brief', () {
      expect(RoleColorTokens.admin.light, const Color(0xFF465FFF));
      expect(RoleColorTokens.teknisi.light, const Color(0xFF0369A1));
      expect(RoleColorTokens.kolektor.light, const Color(0xFFB45309));
      expect(RoleColorTokens.agen.light, const Color(0xFF047857));
      expect(RoleColorTokens.pelanggan.light, const Color(0xFF465FFF));
    });

    test('status umum dipetakan ke makna yang benar', () {
      const s = SemanticColors.light;
      expect(s.forStatus('paid'), s.success);
      expect(s.forStatus('pending'), s.warning);
      expect(s.forStatus('failed'), s.danger);
      expect(s.forStatus('open'), s.info);
      expect(s.forStatus('apa-saja'), s.neutral);
    });
  });

  group('komponen', () {
    testWidgets('ColoredStatCard: nominal panjang di kartu sempit dan teks besar tidak overflow', (t) async {
      await t.pumpWidget(_host(
        const Row(children: [
          Expanded(child: ColoredStatCard(label: 'Pendapatan bulan ini', value: 'Rp 1.234.567.890.123', icon: Icons.payments_rounded, tone: StatTone.success)),
          SizedBox(width: 8),
          Expanded(child: ColoredStatCard(label: 'Belum bayar', value: '12', icon: Icons.warning_rounded, tone: StatTone.warning)),
        ]),
        width: 320,
        textScale: 2,
      ));
      await t.pumpAndSettle();
      expect(t.takeException(), isNull);
      expect(find.text('Rp 1.234.567.890.123'), findsOneWidget);
    });

    testWidgets('HeroCard menampilkan judul dan nilai, bisa ditekan', (t) async {
      var tapped = 0;
      await t.pumpWidget(_host(HeroCard(title: 'Pendapatan', value: 'Rp 5.000.000', caption: 'Bulan ini', onTap: () => tapped++), b: Brightness.dark));
      await t.pumpAndSettle();
      expect(find.text('Pendapatan'), findsOneWidget);
      expect(find.text('Rp 5.000.000'), findsOneWidget);
      await t.tap(find.text('Pendapatan'));
      expect(tapped, 1);
    });

    testWidgets('nilai statcard berubah dengan animasi lalu menetap', (t) async {
      final value = ValueNotifier('10');
      await t.pumpWidget(_host(ValueListenableBuilder<String>(
        valueListenable: value,
        builder: (_, v, __) => ColoredStatCard(label: 'Aktif', value: v, icon: Icons.people_rounded),
      )));
      await t.pumpAndSettle();
      value.value = '11';
      await t.pump();
      await t.pumpAndSettle();
      expect(find.text('11'), findsOneWidget);
      expect(find.text('10'), findsNothing);
    });

    testWidgets('ProgressCard memotong progres di luar 0..1', (t) async {
      await t.pumpWidget(_host(const ProgressCard(title: 'Penagihan', progress: 2.5, valueText: '100%')));
      await t.pumpAndSettle();
      expect(t.takeException(), isNull);
      final bar = t.widget<LinearProgressIndicator>(find.byType(LinearProgressIndicator));
      expect(bar.value, 1.0);
    });

    testWidgets('StatusChip.fromStatus memakai teks, bukan hanya warna', (t) async {
      late Widget chip;
      await t.pumpWidget(_host(Builder(builder: (context) {
        chip = StatusChip.fromStatus(context, 'paid', label: 'Lunas', icon: Icons.check_circle_rounded);
        return chip;
      })));
      expect(find.text('Lunas'), findsOneWidget);
      expect(find.byIcon(Icons.check_circle_rounded), findsOneWidget);
    });

    testWidgets('QuickActionTile punya target sentuh >= 48dp dan memanggil onTap', (t) async {
      var n = 0;
      await t.pumpWidget(_host(QuickActionTile(icon: Icons.add_rounded, label: 'Tambah', onTap: () => n++)));
      await t.pumpAndSettle();
      expect(t.getSize(find.byType(QuickActionTile)).height, greaterThanOrEqualTo(48));
      await t.tap(find.text('Tambah'));
      expect(n, 1);
    });

    testWidgets('tanpa ekstensi tema, komponen tetap tampil (cadangan)', (t) async {
      await t.pumpWidget(MaterialApp(
        theme: ThemeData(useMaterial3: true),
        home: const Scaffold(body: ColoredStatCard(label: 'X', value: '1', icon: Icons.info_rounded)),
      ));
      await t.pumpAndSettle();
      expect(t.takeException(), isNull);
    });

    testWidgets('FadeSlideIn tidak mengulang animasi saat rebuild', (t) async {
      var label = 'a';
      late StateSetter set;
      await t.pumpWidget(MaterialApp(
        home: StatefulBuilder(builder: (context, setState) {
          set = setState;
          return FadeSlideIn(child: Text(label));
        }),
      ));
      await t.pumpAndSettle();
      set(() => label = 'b');
      await t.pump();
      final fade = t.widget<FadeTransition>(find.byType(FadeTransition).first);
      expect(fade.opacity.value, 1.0);
    });
  });
}
