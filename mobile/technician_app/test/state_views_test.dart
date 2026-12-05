import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/core/widgets/state_views.dart';

void main() {
  testWidgets('EmptyState inside a ListView (unbounded height) does not throw', (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      home: Scaffold(body: ListView(children: const [EmptyState(icon: Icons.event_busy, message: 'Kosong')])),
    ));
    expect(tester.takeException(), isNull);
    expect(find.text('Kosong'), findsOneWidget);
  });
}
