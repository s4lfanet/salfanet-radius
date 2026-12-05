import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

Widget _app(Widget child, {double width = 400, bool reduced = false}) => MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(size: Size(width, 800), disableAnimations: reduced),
        child: child,
      ),
    );

void main() {
  test('WindowSize memetakan breakpoint 600 dan 840', () {
    expect(WindowSize.fromWidth(599), WindowSize.compact);
    expect(WindowSize.fromWidth(600), WindowSize.medium);
    expect(WindowSize.fromWidth(839), WindowSize.medium);
    expect(WindowSize.fromWidth(840), WindowSize.expanded);
  });

  testWidgets('adaptiveNavScaffold: NavigationBar di ponsel, NavigationRail di tablet', (tester) async {
    Widget build() => Builder(
          builder: (context) => adaptiveNavScaffold(
            context: context,
            body: const Text('isi'),
            index: 0,
            onSelected: (_) {},
            destinations: const [
              NavigationDestination(icon: Icon(Icons.home), label: 'A'),
              NavigationDestination(icon: Icon(Icons.search), label: 'B'),
            ],
          ),
        );
    await tester.pumpWidget(_app(build(), width: 400));
    expect(find.byType(NavigationBar), findsOneWidget);
    expect(find.byType(NavigationRail), findsNothing);
    await tester.pumpWidget(_app(build(), width: 900));
    expect(find.byType(NavigationRail), findsOneWidget);
    expect(find.byType(NavigationBar), findsNothing);
  });

  testWidgets('ListDetailLayout: satu panel di ponsel, dua panel di tablet', (tester) async {
    const layout = ListDetailLayout(master: Text('daftar'), detail: Text('detail'));
    await tester.pumpWidget(_app(layout, width: 400));
    expect(find.text('daftar'), findsOneWidget);
    expect(find.text('detail'), findsNothing);
    await tester.pumpWidget(_app(layout, width: 1000));
    expect(find.text('daftar'), findsOneWidget);
    expect(find.text('detail'), findsOneWidget);
  });

  testWidgets('SkeletonList berhenti beranimasi saat reduced motion', (tester) async {
    await tester.pumpWidget(_app(const SkeletonList(), reduced: true));
    await tester.pumpAndSettle();
    expect(find.byType(SkeletonList), findsOneWidget);
  });

  testWidgets('ResponsiveContainer membatasi lebar', (tester) async {
    await tester.pumpWidget(_app(const ResponsiveContainer(maxWidth: 300, child: SizedBox(key: Key('c'), width: 1000, height: 10)), width: 1000));
    expect(tester.getSize(find.byKey(const Key('c'))).width, 300);
  });

  testWidgets('LazyIndexedStack membangun tab saat pertama dibuka dan menjaganya tetap hidup', (tester) async {
    var built = 0;
    Widget stack(int i) => _app(
          LazyIndexedStack(index: i, children: [
            const Text('satu'),
            Builder(builder: (_) {
              built++;
              return const Text('dua');
            }),
          ]),
        );
    await tester.pumpWidget(stack(0));
    expect(built, 0);
    expect(find.text('satu'), findsOneWidget);
    await tester.pumpWidget(stack(1));
    expect(built, greaterThan(0));
    expect(find.text('dua'), findsOneWidget);
    await tester.pumpWidget(stack(0));
    // Tab kedua tetap ada di tree (offstage) setelah ditinggalkan.
    expect(find.text('dua', skipOffstage: false), findsOneWidget);
  });

  testWidgets('PermissionGuideSheet menampilkan izin dan memintanya', (tester) async {
    var granted = false;
    var requested = 0;
    final items = [
      PermissionItem(
        icon: Icons.notifications_outlined,
        title: 'Notifikasi',
        reason: 'Info tagihan dan tiket',
        isGranted: () async => granted,
        request: () async {
          requested++;
          granted = true;
          return true;
        },
      ),
    ];
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: PermissionGuideSheet(items: items, openSettings: () async {}))));
    await tester.pumpAndSettle();
    expect(find.text('Notifikasi'), findsOneWidget);
    expect(find.text('Izinkan sekarang'), findsOneWidget);
    await tester.tap(find.text('Izinkan sekarang'));
    await tester.pumpAndSettle();
    expect(requested, 1);
  });
}
