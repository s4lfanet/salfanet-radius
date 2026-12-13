// Layar Sistem dan Pembaruan Admin: data utuh dan galat server pada lebar sempit dan teks besar.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data atau alur server benar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:admin_app/core/api/api_client.dart';
import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/features/resources/settings_resources.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'test_support.dart';

class _Api implements HttpClientAdapter {
  bool fail = false;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final headers = {
      Headers.contentTypeHeader: ['application/json'],
    };
    if (fail) return ResponseBody.fromString(jsonEncode({'error': 'Server sedang bermasalah'}), 500, headers: headers);
    if (options.path.contains('/api/admin/system/info')) {
      return ResponseBody.fromString(jsonEncode({'version': '5.52.0', 'gitBranch': 'master', 'commit': '77bcb884', 'hasUpdate': true, 'behindCount': 2, 'commitMessage': 'Rilis gabungan Desember 2026 dengan banyak perubahan pada monitoring perangkat', 'commitDate': '2026-12-13T03:00:00Z', 'totalCommits': 1520}), 200, headers: headers);
    }
    if (options.path.contains('/api/admin/system/changelog')) {
      return ResponseBody.fromString(jsonEncode({'hasUpdate': true, 'commits': [{'hash': 'abc1234def', 'subject': 'fix: perbaikan tampilan'}, {'hash': 'fed4321cba', 'subject': 'feat: fitur baru'}]}), 200, headers: headers);
    }
    return ResponseBody.fromString(jsonEncode({'success': true}), 200, headers: headers);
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
          await t.pumpWidget(AuthMaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const SystemUpdateScreen()));
          await t.pumpAndSettle();
        }

        testWidgets('dengan data utuh, $tag', (t) async {
          api.fail = false;
          await pump(t);
          expect(find.text('Versi 5.52.0'), findsOneWidget);
          expect(find.text('Perbarui Sekarang'), findsOneWidget);
          await _scrollTo(t, find.text('fix: perbaikan tampilan'));
          expect(find.text('fix: perbaikan tampilan'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('galat server menampilkan pesan, bukan layar kosong, $tag', (t) async {
          api.fail = true;
          await pump(t);
          expect(find.text('Versi 5.52.0'), findsNothing);
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
