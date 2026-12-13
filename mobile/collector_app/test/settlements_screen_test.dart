// Layar Setoran Saya Kolektor: mode harian, bulan ini, kosong, dan galat server pada lebar sempit dan teks besar.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data atau alur server benar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:collector_app/core/api/api_client.dart';
import 'package:collector_app/core/theme/app_theme.dart';
import 'package:collector_app/features/settlements/settlements_screen.dart';

class _FakeApi implements HttpClientAdapter {
  bool fail = false;
  bool empty = false;

  Object body(String path) => <String, dynamic>{};

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final headers = {
      Headers.contentTypeHeader: ['application/json'],
    };
    if (fail) return ResponseBody.fromString(jsonEncode({'error': 'Server sedang bermasalah'}), 500, headers: headers);
    return ResponseBody.fromString(jsonEncode(body(options.path)), 200, headers: headers);
  }

  @override
  void close({bool force = false}) {}
}

/// Daftar bersifat lazy: pada teks 2x header memenuhi layar, jadi gulir sampai baris terlihat.
Future<void> _scrollTo(WidgetTester t, Finder item) async {
  final list = find.byWidgetPredicate((w) => w is Scrollable && w.axisDirection == AxisDirection.down).hitTestable().first;
  await t.scrollUntilVisible(item.first, 200, scrollable: list);
}

class _Api extends _FakeApi {
  @override
  Object body(String path) {
    if (empty) return path.endsWith('/range') ? {'rows': []} : {'summary': {}, 'invoices': []};
    if (path.endsWith('/range')) {
      return {
        'rows': [
          {'date': '2026-12-12', 'invoice_count': 14, 'cash_amount': 2150000, 'total_amount': 3875000, 'confirmed_by': 'Admin Keuangan'},
          {'date': '2026-12-11', 'invoice_count': 3, 'cash_amount': 450000, 'total_amount': 450000, 'confirmed_by': null},
        ],
      };
    }
    return {
      'summary': {'total_amount': 12875000, 'cash_amount': 9150000, 'transfer_amount': 3725000},
      'invoices': [
        {'customerName': 'Budi Santoso Wiryawan Kusumaningrat', 'invoiceNumber': 'INV-2026-12-000412', 'profileName': 'Fiber 30 Mbps Rumahan Hemat', 'amount': 200000, 'paymentMethod': 'cash'},
        {'customerName': 'Siti', 'invoiceNumber': 'INV-2026-12-000413', 'amount': 150000, 'paymentMethod': 'transfer'},
      ],
    };
  }
}

void main() {
  final api = _Api();

  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
    ApiClient.instance.initForTest(api);
  });

  for (final w in [320.0, 412.0]) {
    for (final s in [1.0, 2.0]) {
      for (final dark in [false, true]) {
        final tag = '${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}';

        Future<void> pump(WidgetTester t) async {
          t.view.physicalSize = Size(w, 900);
          t.view.devicePixelRatio = 1;
          addTearDown(t.view.reset);
          t.platformDispatcher.textScaleFactorTestValue = s;
          addTearDown(t.platformDispatcher.clearAllTestValues);
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const SettlementsScreen()));
          await t.pumpAndSettle();
        }

        testWidgets('setoran harian dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await _scrollTo(t, find.text('Siti'));
          expect(find.text('Siti'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('setoran bulan ini dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await t.tap(find.text('Bulan ini'));
          await t.pumpAndSettle();
          expect(find.text('2026-12-12'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('setoran kosong menampilkan pesan, $tag', (t) async {
          api..fail = false..empty = true;
          await pump(t);
          expect(find.text('Tidak ada setoran'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('setoran galat server menampilkan pesan, bukan layar kosong, $tag', (t) async {
          api..fail = true..empty = false;
          await pump(t);
          expect(find.text('Tidak ada setoran'), findsNothing);
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
