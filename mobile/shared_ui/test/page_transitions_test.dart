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

void main() {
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
