import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

Widget _host(double width, {double textScale = 1, bool reduced = false, int count = 8, void Function(int)? onTap}) {
  return MaterialApp(
    home: MediaQuery(
      data: MediaQueryData(size: Size(width, 800), textScaler: TextScaler.linear(textScale), disableAnimations: reduced),
      child: Scaffold(
        body: SingleChildScrollView(
          child: SizedBox(
            width: width,
            child: MenuGrid(children: [
              for (var i = 0; i < count; i++)
                MenuTile(icon: Icons.router_outlined, label: 'Perangkat ONT GenieACS panjang $i', color: Colors.blue, onTap: () => onTap?.call(i)),
            ]),
          ),
        ),
      ),
    ),
  );
}

void main() {
  test('jumlah kolom mengikuti lebar dan ukuran teks', () {
    expect(menuColumnsFor(288, 1), 2);
    expect(menuColumnsFor(328, 1), 3);
    expect(menuColumnsFor(390, 1), 3);
    expect(menuColumnsFor(390, 1.5), 2);
    expect(menuColumnsFor(700, 1), 4);
    expect(menuColumnsFor(900, 1), 5);
    expect(menuColumnsFor(1200, 1), 6);
  });

  for (final w in [320.0, 360.0, 411.0, 600.0, 900.0]) {
    for (final s in [1.0, 2.0]) {
      testWidgets('tanpa overflow pada lebar $w, teks ×$s', (t) async {
        await t.pumpWidget(_host(w, textScale: s));
        await t.pumpAndSettle();
        expect(t.takeException(), isNull);
        expect(find.byType(MenuTile), findsNWidgets(8));
      });
    }
  }

  testWidgets('ketukan langsung bekerja dan reduced motion menampilkan semua tile', (t) async {
    int? tapped;
    await t.pumpWidget(_host(390, reduced: true, onTap: (i) => tapped = i));
    await t.tap(find.byType(MenuTile).at(2));
    expect(tapped, 2);
  });

  testWidgets('tile bisa diketuk saat animasi masuk masih berjalan', (t) async {
    int? tapped;
    await t.pumpWidget(_host(390, onTap: (i) => tapped = i));
    await t.pump(const Duration(milliseconds: 50));
    await t.tap(find.byType(MenuTile).first, warnIfMissed: false);
    expect(tapped, 0);
  });
}
