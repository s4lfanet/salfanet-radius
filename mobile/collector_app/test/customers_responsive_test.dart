// Layar Pelanggan Kolektor dengan data contoh (adapter HTTP palsu, hanya di tes) pada lebar sempit dan teks besar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:collector_app/core/api/api_client.dart';
import 'package:collector_app/core/theme/app_theme.dart';
import 'package:collector_app/features/customers/customers_screen.dart';

class _FakeApi implements HttpClientAdapter {
  _FakeApi(this.respond);
  final Object Function(String path) respond;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    return ResponseBody.fromString(jsonEncode(respond(options.path)), 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}
}

const _nama = 'Budi Santoso Wiryawan Kusumaningrat dari Perumahan Griya Melati Indah';

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
    ApiClient.instance.initForTest(_FakeApi((path) => path.contains('/api/collector/users')
          ? {
              'users': [
                {'id': '1', 'name': _nama, 'username': 'budi.santoso.wiryawan', 'phone': '081234567890', 'status': 'active', 'unpaid_count': 3, 'unpaid_amount': 1250000, 'has_overdue': true, 'address': 'Jl. Melati Indah Blok C nomor 12, RT 03/RW 04'},
                {'id': '2', 'name': 'Siti Aminah', 'username': 'siti.a', 'phone': '0812', 'status': 'isolated', 'unpaid_count': 1, 'unpaid_amount': 175000},
                {'id': '3', 'name': 'Andi Pratama', 'username': 'andi.p', 'status': 'active', 'unpaid_count': 0, 'unpaid_amount': 0, 'pay_status': 'paid'},
              ]
            }
          : <String, dynamic>{}));
  });

  for (final w in [320.0, 360.0, 412.0, 600.0]) {
    for (final s in [1.0, 1.5, 2.0]) {
      for (final dark in [false, true]) {
        testWidgets('pelanggan Kolektor dengan data utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
          t.view.physicalSize = Size(w, 900);
          t.view.devicePixelRatio = 1;
          addTearDown(t.view.reset);
          t.platformDispatcher.textScaleFactorTestValue = s;
          addTearDown(t.platformDispatcher.clearAllTestValues);
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const CustomersScreen()));
          await t.pumpAndSettle();
          expect(find.textContaining('Andi Pratama'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
