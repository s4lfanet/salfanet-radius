// Layar Tagihan Admin dengan data contoh (adapter HTTP palsu, hanya di tes) pada lebar sempit dan teks besar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'package:admin_app/core/api/api_client.dart';
import 'package:admin_app/core/theme/app_theme.dart';
import 'package:admin_app/features/auth/auth_provider.dart';
import 'package:admin_app/features/invoices/invoice_list_screen.dart';
import 'package:admin_app/features/invoices/invoice_provider.dart';
import 'package:admin_app/models/admin_user.dart';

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

const _nama = 'Budi Santoso Wiryawan Kusumaningrat dari Perumahan Griya Melati Indah';

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
    ApiClient.instance.initForTest(_FakeApi((path) => {
          'invoices': [
            {'id': '1', 'invoiceNumber': 'INV-2026-12-0042', 'amount': 1250000, 'status': 'OVERDUE', 'dueDate': '2026-12-05T00:00:00Z', 'customerName': _nama, 'customerUsername': 'budi.santoso.wiryawan'},
            {'id': '2', 'invoiceNumber': 'INV-2026-12-0043', 'amount': 175000, 'status': 'PENDING', 'dueDate': '2026-12-25T00:00:00Z', 'customerName': 'Siti Aminah', 'customerUsername': 'siti.a'},
          ],
          'totalPages': 1,
          'stats': {'total': 2, 'unpaid': 2, 'paid': 0, 'pending': 1, 'overdue': 1, 'totalUnpaidAmount': 1425000, 'totalPaidAmount': 0},
        }));
  });

  for (final w in [320.0, 360.0, 412.0, 600.0]) {
    for (final s in [1.0, 1.5, 2.0]) {
      for (final dark in [false, true]) {
        testWidgets('tagihan Admin dengan data utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
          t.view.physicalSize = Size(w, 900);
          t.view.devicePixelRatio = 1;
          addTearDown(t.view.reset);
          t.platformDispatcher.textScaleFactorTestValue = s;
          addTearDown(t.platformDispatcher.clearAllTestValues);
          await t.pumpWidget(ChangeNotifierProvider(create: (_) => AuthProvider()..user = AdminUser(id: '1', username: 'admin', name: 'Rina Kartika', role: 'SUPER_ADMIN'), child: ChangeNotifierProvider(create: (_) => InvoiceProvider(), child: MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const InvoiceListScreen()))));
          await t.pumpAndSettle();
          expect(find.textContaining('Siti Aminah'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
