import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/core/widgets/azure.dart';

Widget _host(Widget child, {ThemeData? theme, double width = 320, double scale = 1}) => MaterialApp(
      theme: theme ?? AppTheme.light,
      home: MediaQuery(
        data: MediaQueryData(size: Size(width, 640), textScaler: TextScaler.linear(scale)),
        child: Scaffold(body: Center(child: SizedBox(width: width, child: child))),
      ),
    );

void main() {
  test('Azure Ocean palette', () {
    expect(AppTheme.light.colorScheme.primary, const Color(0xFF0369A1));
    expect(AppTheme.light.scaffoldBackgroundColor, const Color(0xFFF1F4F9));
    expect(AppTheme.dark.scaffoldBackgroundColor, const Color(0xFF0E1A2B));
  });

  test('statusTone maps backend statuses', () {
    expect(statusTone('PAID'), Tone.success);
    expect(statusTone('OPEN'), Tone.primary);
    expect(statusTone('rejected'), Tone.danger);
    expect(statusTone('whatever'), Tone.neutral);
  });

  for (final theme in [AppTheme.light, AppTheme.dark]) {
    testWidgets('StatCard fits the Beranda grid cell (320dp screen) with 2x text (${theme.brightness.name})', (tester) async {
      await tester.pumpWidget(_host(
        SizedBox(height: 221, width: 138, child: StatCard(label: 'Tiket belum diambil', value: '12', icon: Icons.inbox_outlined, onTap: () {})),
        theme: theme,
        scale: 2,
      ));
      expect(tester.takeException(), isNull);
      expect(find.text('12'), findsOneWidget);
    });
  }

  testWidgets('StatusBadge shows Indonesian label', (tester) async {
    await tester.pumpWidget(_host(const StatusBadge('paid')));
    expect(find.text('Lunas'), findsOneWidget);
  });

  testWidgets('CardTile renders title, subtitle and handles tap', (tester) async {
    var tapped = false;
    await tester.pumpWidget(_host(CardTile(title: const Text('Budi'), subtitle: const Text('Jl. Mawar'), onTap: () => tapped = true)));
    await tester.tap(find.text('Budi'));
    expect(tapped, isTrue);
    expect(find.text('Jl. Mawar'), findsOneWidget);
  });

  testWidgets('QuickActionCard has a 48dp+ touch target', (tester) async {
    await tester.pumpWidget(_host(QuickActionCard(icon: Icons.fingerprint, label: 'Absen', onTap: () {})));
    expect(tester.getSize(find.byType(QuickActionCard)).height, greaterThanOrEqualTo(48));
  });

  testWidgets('WelcomeHeader shows trailing action and long name without overflow', (tester) async {
    await tester.pumpWidget(_host(
      const WelcomeHeader(name: 'Nama Teknisi Yang Sangat Panjang Sekali Untuk Uji', subtitle: 'Portal Teknisi', trailing: Icon(Icons.notifications_outlined)),
      scale: 2,
    ));
    expect(find.byIcon(Icons.notifications_outlined), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
