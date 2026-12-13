// Layar Notifikasi Agen: data utuh, kosong, dan galat server pada lebar sempit dan teks besar.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data atau alur server benar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:agent_app/core/api/api_client.dart';
import 'package:agent_app/core/theme/app_theme.dart';
import 'package:agent_app/features/notifications/notifications_screen.dart';

class _Api implements HttpClientAdapter {
  bool fail = false;
  bool empty = false;

  Object body() => empty
      ? {'notifications': [], 'unreadCount': 0}
      : {
          'unreadCount': 1,
          'notifications': [
            {'id': 'n1', 'type': 'deposit', 'title': 'Deposit Rp 500.000 berhasil dikonfirmasi oleh admin keuangan', 'message': 'Saldo Anda bertambah dan voucher bisa dibuat kembali.', 'isRead': false, 'createdAt': '2026-12-12T03:00:00Z'},
            {'id': 'n2', 'type': 'voucher', 'title': 'Voucher terjual', 'message': 'Paket 1 hari terjual 3 buah.', 'isRead': true, 'createdAt': '2026-12-11T03:00:00Z'},
          ],
        };

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final headers = {
      Headers.contentTypeHeader: ['application/json'],
    };
    if (fail) return ResponseBody.fromString(jsonEncode({'error': 'Server sedang bermasalah'}), 500, headers: headers);
    return ResponseBody.fromString(jsonEncode(body()), 200, headers: headers);
  }

  @override
  void close({bool force = false}) {}
}

/// Daftar bersifat lazy: pada teks 2x header memenuhi layar, jadi gulir sampai baris terlihat.
Future<void> _scrollTo(WidgetTester t, Finder item) async {
  final list = find.byWidgetPredicate((w) => w is Scrollable && w.axisDirection == AxisDirection.down).hitTestable().first;
  await t.scrollUntilVisible(item, 200, scrollable: list);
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
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const NotificationsScreen()));
          await t.pumpAndSettle();
        }

        testWidgets('notifikasi dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await _scrollTo(t, find.textContaining('Voucher terjual'));
          expect(find.textContaining('Voucher terjual'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('notifikasi kosong menampilkan pesan, $tag', (t) async {
          api..fail = false..empty = true;
          await pump(t);
          expect(find.text('Belum ada notifikasi'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('notifikasi galat server menampilkan pesan, bukan layar kosong, $tag', (t) async {
          api..fail = true..empty = false;
          await pump(t);
          expect(find.text('Belum ada notifikasi'), findsNothing);
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
