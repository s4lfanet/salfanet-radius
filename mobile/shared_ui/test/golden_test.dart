import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

/// Golden test komponen bersama. Baseline dibuat di CI Linux
/// (workflow "Build Native APKs", input update_goldens) agar rendering sama.
Widget _sample() => Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          SectionHeader('Ringkasan Hari Ini', action: 'Semua', onAction: () {}),
          const Row(
            children: [
              RoleIconTile(icon: Icons.people_alt_rounded, color: Color(0xFF465FFF)),
              SizedBox(width: 12),
              RoleIconTile(icon: Icons.storefront_rounded, color: Color(0xFF10B981), size: 56),
              SizedBox(width: 12),
              RoleIconTile(icon: Icons.assignment_rounded, color: Color(0xFFF59E0B), size: 32),
            ],
          ),
          const SizedBox(height: 16),
          const SizedBox(height: 120, child: SkeletonList()),
        ],
      ),
    );

void main() {
  for (final (name, theme) in [
    ('terang', ThemeData(useMaterial3: true, brightness: Brightness.light)),
    ('gelap', ThemeData(useMaterial3: true, brightness: Brightness.dark)),
  ]) {
    testWidgets('komponen bersama $name', (tester) async {
      tester.view.physicalSize = const Size(400, 360);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: theme,
          home: MediaQuery(
            data: const MediaQueryData(size: Size(400, 360), disableAnimations: true),
            child: Scaffold(body: _sample()),
          ),
        ),
      );
      await tester.pump();
      await expectLater(find.byType(Scaffold), matchesGoldenFile('goldens/komponen_bersama_$name.png'));
    });
  }
}
