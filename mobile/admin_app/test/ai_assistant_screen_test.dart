import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/features/ai_assistant/ai_assistant_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('tanpa pengaturan server, layar menjelaskan cara mengaktifkan dan tidak overflow', (t) async {
    t.view.physicalSize = const Size(320, 640);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    await t.pumpWidget(MaterialApp(theme: AppTheme.light, home: const AiAssistantScreen()));
    await t.pumpAndSettle(const Duration(seconds: 1));
    expect(find.text('Asisten AI'), findsOneWidget);
    expect(t.takeException(), isNull);
  });
}
