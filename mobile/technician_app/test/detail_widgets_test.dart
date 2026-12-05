import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/core/widgets/azure.dart';

Widget _host(Widget child, {ThemeData? theme, double scale = 1}) => MaterialApp(
      theme: theme ?? AppTheme.light,
      home: MediaQuery(
        data: MediaQueryData(size: const Size(320, 640), textScaler: TextScaler.linear(scale)),
        child: Scaffold(body: SingleChildScrollView(child: SizedBox(width: 320, child: child))),
      ),
    );

void main() {
  for (final theme in [AppTheme.light, AppTheme.dark]) {
    testWidgets('detail widgets tidak overflow pada 320dp, teks 2x (${theme.brightness.name})', (tester) async {
      await tester.pumpWidget(_host(
        Column(children: const [
          NoticeBox(message: 'Pelanggan ini diblokir. Pelunasan dan pengaktifan kembali hanya bisa dilakukan oleh admin.', tone: Tone.danger),
          SectionCard(title: 'Pelanggan', trailing: StatusBadge('blocked', label: 'Diblokir'), children: [
            InfoRow('Alamat', 'Jl. Mawar Raya No. 12 RT 03 RW 04, Kelurahan Sukamaju, Kecamatan Cibinong'),
            InfoRow('Paket', 'Paket Rumah 20 Mbps (20M/10M)'),
          ]),
          SignalChip('-27.4'),
        ]),
        theme: theme,
        scale: 2,
      ));
      expect(tester.takeException(), isNull);
      expect(find.text('-27.4 dBm'), findsOneWidget);
    });
  }

  testWidgets('SignalChip menampilkan strip saat nilai tidak ada', (tester) async {
    await tester.pumpWidget(_host(const SignalChip('-')));
    expect(find.text('-'), findsOneWidget);
  });
}
