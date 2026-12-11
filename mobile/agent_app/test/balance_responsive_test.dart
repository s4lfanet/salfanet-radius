// Layar Saldo Agen dengan data contoh (adapter HTTP palsu, hanya di tes) pada lebar sempit dan teks besar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:agent_app/core/api/api_client.dart';
import 'package:agent_app/core/theme/app_theme.dart';
import 'package:agent_app/features/balance/balance_screen.dart';

class _FakeApi implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final body = options.path.contains('/api/agent/dashboard')
        ? {
            'agent': {'name': 'Agen Sukamaju Makmur Sentosa', 'balance': 1250000000, 'minBalance': 2000000000},
            'deposits': [
              {'id': '1', 'amount': 1250000000, 'status': 'PAID', 'createdAt': '2026-12-10T02:00:00Z'},
              {'id': '2', 'amount': 175000, 'status': 'PENDING', 'createdAt': '2026-12-09T02:00:00Z'},
            ],
            'paymentGateways': <dynamic>[],
          }
        : <String, dynamic>{};
    return ResponseBody.fromString(jsonEncode(body), 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
    ApiClient.instance.initForTest(_FakeApi());
  });

  for (final w in [320.0, 360.0, 412.0, 600.0]) {
    for (final s in [1.0, 1.5, 2.0]) {
      for (final dark in [false, true]) {
        testWidgets('saldo Agen dengan data utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
          t.view.physicalSize = Size(w, 1000);
          t.view.devicePixelRatio = 1;
          addTearDown(t.view.reset);
          t.platformDispatcher.textScaleFactorTestValue = s;
          addTearDown(t.platformDispatcher.clearAllTestValues);
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const BalanceScreen()));
          await t.pumpAndSettle();
          expect(find.textContaining('1.250.000.000'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
