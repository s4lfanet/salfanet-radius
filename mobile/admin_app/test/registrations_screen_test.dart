// Layar Registrasi Pelanggan Admin: data utuh, kosong, dan galat server pada lebar sempit dan teks besar.
// Adapter HTTP palsu hanya di tes; ini bukti layar bisa dirender, bukan bukti data atau alur server benar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:admin_app/core/api/api_client.dart';
import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/features/registrations/registration_list_screen.dart';
import 'package:admin_app/features/registrations/registration_provider.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';

import 'test_support.dart';

class _Api implements HttpClientAdapter {
  bool fail = false;
  bool empty = false;

  Object body() => empty ? {'registrations': [], 'stats': {'pending': 0, 'approved': 0, 'installed': 0, 'active': 0, 'rejected': 0}} : {'registrations': [{'id': 'r1', 'name': 'Dewi Anggraini Puspitasari Handayani', 'phone': '081234567890', 'address': 'Jl. Melati Raya No. 12 RT 03 RW 05 Sukamaju', 'status': 'PENDING', 'createdAt': '2026-12-12T03:00:00Z', 'profile': {'name': 'Paket Rumah 20 Mbps', 'price': 150000, 'downloadSpeed': 20, 'uploadSpeed': 10}, 'area': {'id': 'a1', 'name': 'Sukamaju Utara'}}, {'id': 'r2', 'name': 'Agus Salim', 'phone': '081298765432', 'address': 'Jl. Kenanga 4', 'status': 'PENDING', 'createdAt': '2026-12-11T03:00:00Z'}], 'stats': {'pending': 2, 'approved': 5, 'installed': 3, 'active': 40, 'rejected': 1}};

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final headers = {
      Headers.contentTypeHeader: ['application/json'],
    };
    if (!options.path.contains('/api/admin/registrations')) return ResponseBody.fromString(jsonEncode({'success': true}), 200, headers: headers);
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
          await t.pumpWidget(AuthMaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: ChangeNotifierProvider(create: (_) => RegistrationProvider(), child: const RegistrationListScreen())));
          await t.pumpAndSettle();
        }

        testWidgets('dengan data utuh, $tag', (t) async {
          api..fail = false..empty = false;
          await pump(t);
          await _scrollTo(t, find.text('Dewi Anggraini Puspitasari Handayani'));
          expect(find.text('Dewi Anggraini Puspitasari Handayani'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('kosong menampilkan pesan, $tag', (t) async {
          api..fail = false..empty = true;
          await pump(t);
          expect(find.text('Tidak ada registrasi yang menunggu'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('galat server menampilkan pesan, bukan layar kosong, $tag', (t) async {
          api..fail = true..empty = false;
          await pump(t);
          expect(find.text('Tidak ada registrasi yang menunggu'), findsNothing);
          expect(find.textContaining('Server sedang bermasalah'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
