// Layar Ajak Teman Admin: data utuh, kosong, dan galat server pada lebar sempit dan teks besar.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data atau alur server benar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:admin_app/core/api/api_client.dart';
import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/features/referrals/referral_list_screen.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'test_support.dart';

class _Api implements HttpClientAdapter {
  bool fail = false;
  bool empty = false;

  Object body() => empty ? {'rewards': [], 'stats': {'totalCredited': 0, 'referredUsers': 0}} : {'rewards': [{'id': 'f1', 'status': 'PENDING', 'type': 'FIRST_PAYMENT', 'amount': 25000, 'createdAt': '2026-12-12T03:00:00Z', 'referrer': {'id': 'u1', 'name': 'Rahmat Hidayat Nugraha Pratama', 'username': 'rahmat', 'referralCode': 'RAHMAT1'}, 'referred': {'id': 'u2', 'name': 'Wulan Sari', 'username': 'wulan'}}, {'id': 'f2', 'status': 'CREDITED', 'type': 'REGISTRATION', 'amount': 10000, 'createdAt': '2026-12-10T03:00:00Z', 'referrer': {'name': 'Tono'}, 'referred': {'name': 'Rina'}}], 'stats': {'totalCredited': 150000, 'referredUsers': 12}};

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final headers = {
      Headers.contentTypeHeader: ['application/json'],
    };
    if (!options.path.contains('/api/admin/referrals')) return ResponseBody.fromString(jsonEncode({'success': true}), 200, headers: headers);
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
    await initializeDateFormatting('id_ID', null);
    final loader = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await loader.load();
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
          await t.pumpWidget(AuthMaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const ReferralListScreen()));
          await t.pumpAndSettle();
        }

        testWidgets('dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await _scrollTo(t, find.text('Rahmat Hidayat Nugraha Pratama'));
          expect(find.text('Rahmat Hidayat Nugraha Pratama'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('kosong menampilkan pesan, $tag', (t) async {
          api..fail = false..empty = true;
          await pump(t);
          expect(find.text('Belum ada bonus ajak teman'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('galat server menampilkan pesan, bukan layar kosong, $tag', (t) async {
          api..fail = true..empty = false;
          await pump(t);
          expect(find.text('Belum ada bonus ajak teman'), findsNothing);
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
