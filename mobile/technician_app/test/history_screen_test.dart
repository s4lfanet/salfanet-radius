// Layar Riwayat absen Teknisi: data utuh, kosong, dan galat server pada lebar sempit dan teks besar.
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
import 'package:technician_app/features/history/history_screen.dart';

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
  Object body(String path) => empty
      ? {'history': []}
      : {
          'history': [
            {'workDate': '2026-12-12', 'checkInAt': '2026-12-12T01:05:00Z', 'checkOutAt': '2026-12-12T10:02:00Z', 'status': 'LATE', 'lateMinutes': 12, 'shiftName': 'Shift Pagi Wilayah Sukamaju Baru'},
            {'workDate': '2026-12-11', 'checkInAt': '2026-12-11T00:55:00Z', 'status': 'PRESENT'},
          ],
        };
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
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const Scaffold(body: HistoryScreen())));
          await t.pumpAndSettle();
        }

        testWidgets('riwayat absen dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await _scrollTo(t, find.text('Terlambat'));
          expect(find.text('Terlambat'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('riwayat absen kosong menampilkan pesan, $tag', (t) async {
          api..fail = false..empty = true;
          await pump(t);
          expect(find.text('Belum ada riwayat absen.'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('riwayat absen galat server menampilkan pesan, $tag', (t) async {
          api..fail = true..empty = false;
          await pump(t);
          expect(find.text('Belum ada riwayat absen.'), findsNothing);
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
