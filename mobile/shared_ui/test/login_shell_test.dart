import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

Widget _app({double width = 360, bool still = false, Brightness brightness = Brightness.light}) {
  return MediaQuery(
    data: MediaQueryData(size: Size(width, 780), disableAnimations: still),
    child: MaterialApp(
      theme: ThemeData(useMaterial3: true, brightness: brightness, colorSchemeSeed: const Color(0xFF465FFF)),
      home: LoginShell(
        background: const Color(0xFF465FFF),
        logo: const Icon(Icons.shield_rounded),
        title: 'PT Internet Contoh Nusantara Sejahtera Bersama',
        appName: 'Aplikasi Admin',
        taglines: const ['Satu', 'Dua'],
        footer: const Text('Server'),
        children: const [Text('Masuk'), TextField(decoration: InputDecoration(labelText: 'Username'))],
      ),
    ),
  );
}

void main() {
  for (final w in [320.0, 360.0, 600.0]) {
    for (final b in Brightness.values) {
      testWidgets('LoginShell tanpa overflow di ${w.toInt()}dp ($b)', (tester) async {
        await tester.pumpWidget(_app(width: w, brightness: b));
        await tester.pump(const Duration(milliseconds: 700));
        expect(tester.takeException(), isNull);
        expect(find.text('Masuk'), findsOneWidget);
        expect(find.text('Satu'), findsOneWidget);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }

  testWidgets('kalimat bergantian tiap beberapa detik', (tester) async {
    await tester.pumpWidget(_app());
    await tester.pump(const Duration(seconds: 5));
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.text('Dua'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('animasi dimatikan: kalimat tetap dan tidak ada timer', (tester) async {
    await tester.pumpWidget(_app(still: true));
    await tester.pump(const Duration(seconds: 9));
    expect(find.text('Satu'), findsOneWidget);
    expect(find.text('Dua'), findsNothing);
  });
}
