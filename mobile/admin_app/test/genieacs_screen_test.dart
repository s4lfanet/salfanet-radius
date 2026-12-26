// Layar GenieACS Admin: menu utuh sampai item terakhir pada lebar sempit dan teks besar.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data atau alur server benar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:admin_app/core/api/api_client.dart';
import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/features/resources/genieacs_resources.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'test_support.dart';

class _Api implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async =>
      ResponseBody.fromString(jsonEncode({'success': true}), 200, headers: {Headers.contentTypeHeader: ['application/json']});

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
          await t.pumpWidget(AuthMaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const GenieacsScreen()));
          await t.pumpAndSettle();
        }

        testWidgets('menu utuh sampai item terakhir, $tag', (t) async {
          await pump(t);
          expect(find.text('Perangkat'), findsOneWidget);
          await _scrollTo(t, find.text('Pengaturan'));
          expect(find.text('Pengaturan'), findsOneWidget);
          for (final hidden in ['Tugas', 'Fault', 'Preset', 'Provision', 'Auto provision', 'Konfigurasi server']) {
            expect(find.text(hidden), findsNothing);
          }
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
