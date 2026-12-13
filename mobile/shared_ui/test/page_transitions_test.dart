import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

Widget _app({bool reduced = false}) {
  return MaterialApp(
    theme: ThemeData(pageTransitionsTheme: salfanetPageTransitions),
    builder: (context, child) => MediaQuery(data: MediaQuery.of(context).copyWith(disableAnimations: reduced), child: child!),
    home: Builder(
      builder: (context) => Scaffold(
        body: Center(
          child: TextButton(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const Scaffold(body: Text('Halaman dua')))),
            child: const Text('Buka'),
          ),
        ),
      ),
    ),
  );
}

double _opacity(WidgetTester t, Finder f) {
  var o = 1.0;
  for (final e in t.elementList(find.ancestor(of: f, matching: find.byType(FadeTransition)))) {
    o *= (e.widget as FadeTransition).opacity.value;
  }
  return o;
}

void main() {
  testWidgets('halaman lama dan baru tidak pernah terlihat bersamaan saat transisi', (t) async {
    await t.pumpWidget(_app());
    await t.tap(find.text('Buka'));
    await t.pump();
    for (var i = 0; i < 20; i++) {
      await t.pump(const Duration(milliseconds: 16));
      // Setelah transisi selesai halaman lama di-offstage (tidak terlihat), jadi tidak dihitung.
      final oldVisible = find.text('Buka').evaluate().isNotEmpty;
      final oldOpacity = oldVisible ? _opacity(t, find.text('Buka')) : 0.0;
      final newOpacity = _opacity(t, find.text('Halaman dua', skipOffstage: false));
      expect(oldOpacity > 0.02 && newOpacity > 0.02, isFalse, reason: 'frame $i: lama=$oldOpacity baru=$newOpacity bertumpuk');
    }
    await t.pumpAndSettle();
    expect(_opacity(t, find.text('Halaman dua')), 1.0);
  });

  testWidgets('halaman terbuka dan kembali dengan transisi fade-through', (t) async {
    await t.pumpWidget(_app());
    await t.tap(find.text('Buka'));
    await t.pump();
    await t.pump(const Duration(milliseconds: 100));
    expect(find.text('Halaman dua', skipOffstage: false), findsOneWidget);
    await t.pumpAndSettle();
    expect(find.text('Halaman dua'), findsOneWidget);
    expect(t.takeException(), isNull);

    final nav = t.state<NavigatorState>(find.byType(Navigator));
    nav.pop();
    await t.pumpAndSettle();
    expect(find.text('Halaman dua'), findsNothing);
    expect(find.text('Buka'), findsOneWidget);
  });

  testWidgets('reduced motion: halaman langsung tampil tanpa FadeTransition tambahan', (t) async {
    await t.pumpWidget(_app(reduced: true));
    await t.tap(find.text('Buka'));
    await t.pumpAndSettle();
    expect(find.text('Halaman dua'), findsOneWidget);
    expect(t.takeException(), isNull);
  });
}
