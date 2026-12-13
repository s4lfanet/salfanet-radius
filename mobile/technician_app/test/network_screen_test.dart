// Layar Jaringan Teknisi (tab Online dan Offline) dengan data contoh dan galat server.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data server benar.
import 'dart:convert';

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

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final path = options.path;
    Object body;
    if (fail && (path.endsWith('/monitor') || path.endsWith('/offline'))) {
      return ResponseBody.fromString(jsonEncode({'error': 'Server sedang bermasalah'}), 500, headers: {
        Headers.contentTypeHeader: ['application/json'],
      });
    }
    if (path.endsWith('/monitor')) {
      body = {
        'stats': {'online': 120, 'offline': 8, 'unknown': 2, 'isolated': 5, 'total': 135},
        'sessions': [
          {'customerName': 'Budi Santoso Wiryawan Kusumaningrat', 'username': 'budi.santoso.wiryawan', 'framedIp': '10.20.30.40', 'profileName': 'Fiber 30 Mbps Rumahan Hemat', 'routerName': 'Router Utama Sukamaju', 'uptime': '12d 04:33:10', 'source': 'PPPoE'},
          {'customerName': 'Siti', 'username': 'siti01', 'framedIp': '10.20.30.41', 'profileName': 'Fiber 10', 'routerName': 'Router B', 'uptime': '1h', 'source': 'Hotspot'},
        ],
      };
    } else if (path.endsWith('/offline')) {
      body = {
        'summary': {'offline': 8, 'unknown': 2},
        'users': [
          {'customerName': 'Agus Prasetyo Nugroho Hadiningrat', 'username': 'agus.p', 'profileName': 'Fiber 20', 'lastSeen': '2026-12-13T02:00:00Z'},
        ],
      };
    } else {
      body = {'incidents': []};
    }
    return ResponseBody.fromString(jsonEncode(body), 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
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
  final api = _FakeApi();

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

        testWidgets('tab Online dengan data utuh, $tag', (t) async {
          api.fail = false;
          await pump(t);
          await t.ensureVisible(find.text('Online').first);
          await t.tap(find.text('Online').first);
          await t.pumpAndSettle();
          expect(find.textContaining('Cari nama'), findsOneWidget);
          await _scrollTo(t, find.textContaining('siti01'));
          expect(find.textContaining('siti01'), findsWidgets);
          expect(t.takeException(), isNull);
        });

        testWidgets('tab Offline dengan data utuh, $tag', (t) async {
          api.fail = false;
          await pump(t);
          await t.ensureVisible(find.text('Offline').first);
          await t.tap(find.text('Offline').first);
          await t.pumpAndSettle();
          await _scrollTo(t, find.textContaining('agus.p').first);
          expect(find.textContaining('agus.p'), findsWidgets);
          expect(t.takeException(), isNull);
        });

        testWidgets('tab Online galat server menampilkan pesan, $tag', (t) async {
          api.fail = true;
          await pump(t);
          await t.ensureVisible(find.text('Online').first);
          await t.tap(find.text('Online').first);
          await t.pumpAndSettle();
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(find.text('Tidak ada pelanggan online.'), findsNothing);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
