// Layar Jaringan Teknisi, tab Gangguan dan Terisolir: data utuh, kosong, dan galat server.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data atau alur server benar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:technician_app/core/api/api_client.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/features/network/network_screen.dart';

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
    if (path.endsWith('/incidents')) {
      return empty
          ? {'incidents': []}
          : {
              'incidents': [
                {'id': 'i1', 'nodeType': 'ODP', 'nodeName': 'ODP-SUKAMAJU-BARU-014 Jalan Mawar Panjang', 'status': 'en_route', 'downCount': 9, 'totalCount': 16, 'assignedToMe': true},
                {'id': 'i2', 'nodeType': 'ODC', 'nodeName': 'ODC-02', 'status': 'open', 'downCount': 30, 'totalCount': 96, 'assigneeName': 'Rudi'},
              ],
            };
    }
    if (path.endsWith('/isolated')) {
      return empty
          ? {'data': [], 'stats': {}}
          : {
              'stats': {'totalIsolated': 5, 'totalUnpaidAmount': 1850000},
              'data': [
                {'name': 'Agus Prasetyo Nugroho Hadiningrat', 'username': 'agus.p', 'profileName': 'Fiber 20', 'unpaidInvoicesCount': 2, 'totalUnpaid': 400000, 'connection': 'offline'},
              ],
            };
    }
    return {'sessions': [], 'users': [], 'stats': {}};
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
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const NetworkScreen()));
          await t.pumpAndSettle();
        }

        Future<void> openTab(WidgetTester t, String name) async {
          await t.ensureVisible(find.text(name).first);
          await t.tap(find.text(name).first);
          await t.pumpAndSettle();
        }

        testWidgets('tab Gangguan dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await _scrollTo(t, find.textContaining('ODC-02'));
          expect(find.textContaining('ODC-02'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('tab Gangguan kosong menampilkan pesan, $tag', (t) async {
          api..fail = false..empty = true;
          await pump(t);
          expect(find.text('Tidak ada gangguan aktif di wilayah Anda.'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('tab Gangguan galat server menampilkan pesan, $tag', (t) async {
          api..fail = true..empty = false;
          await pump(t);
          expect(find.text('Tidak ada gangguan aktif di wilayah Anda.'), findsNothing);
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(t.takeException(), isNull);
        });

        testWidgets('tab Terisolir dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await openTab(t, 'Terisolir');
          await _scrollTo(t, find.textContaining('agus.p'));
          expect(find.textContaining('agus.p'), findsWidgets);
          expect(t.takeException(), isNull);
        });

        testWidgets('tab Terisolir kosong menampilkan pesan, $tag', (t) async {
          api..fail = false..empty = true;
          await pump(t);
          await openTab(t, 'Terisolir');
          expect(find.text('Tidak ada pelanggan terisolir.'), findsOneWidget);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
