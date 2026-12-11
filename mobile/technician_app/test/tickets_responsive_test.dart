// Layar Tiket Teknisi dengan data contoh (adapter HTTP palsu, hanya di tes) pada lebar sempit dan teks besar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:technician_app/core/api/api_client.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/features/tickets/tickets_screen.dart';

class _FakeApi implements HttpClientAdapter {
  _FakeApi(this.respond);
  final Map<String, dynamic> Function(String path) respond;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    return ResponseBody.fromString(jsonEncode(respond(options.path)), 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}
}

const _panjang = 'Internet putus sejak pagi, lampu LOS merah dan modem tidak menyala sama sekali di rumah pelanggan';

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
    ApiClient.instance.initForTest(_FakeApi((path) => {
          'tickets': [
            {'id': '1', 'ticketNumber': 'TKT-0412', 'subject': _panjang, 'status': 'IN_PROGRESS', 'priority': 'HIGH', 'customerName': 'Budi Santoso Wiryawan Kusumaningrat', 'customerPhone': '081234567890', 'areaName': 'Perumahan Griya Melati Indah'},
            {'id': '2', 'ticketNumber': 'TKT-0398', 'subject': 'Ganti kata sandi WiFi', 'status': 'OPEN', 'priority': 'LOW'},
          ]
        }));
  });

  for (final w in [320.0, 360.0, 412.0, 600.0]) {
    for (final s in [1.0, 1.5, 2.0]) {
      for (final dark in [false, true]) {
        testWidgets('tiket Teknisi dengan data utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
          t.view.physicalSize = Size(w, 900);
          t.view.devicePixelRatio = 1;
          addTearDown(t.view.reset);
          t.platformDispatcher.textScaleFactorTestValue = s;
          addTearDown(t.platformDispatcher.clearAllTestValues);
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const Scaffold(body: TicketsScreen())));
          await t.pumpAndSettle();
          expect(find.textContaining('Ganti kata sandi'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
