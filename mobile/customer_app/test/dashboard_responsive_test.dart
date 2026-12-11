// Beranda Pelanggan dengan data contoh (adapter HTTP palsu, hanya di tes) pada lebar sempit dan teks besar.
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'package:customer_app/core/api/api_client.dart';
import 'package:customer_app/core/company/company_provider.dart';
import 'package:customer_app/core/theme/app_theme.dart';
import 'package:customer_app/core/theme/theme_controller.dart';
import 'package:customer_app/features/auth/auth_provider.dart';
import 'package:customer_app/features/dashboard/dashboard_provider.dart';
import 'package:customer_app/features/dashboard/dashboard_screen.dart';
import 'package:customer_app/features/dashboard/promo_provider.dart';
import 'package:customer_app/features/invoices/invoice_provider.dart';
import 'package:customer_app/features/notifications/notifications_provider.dart';
import 'package:customer_app/models/customer.dart';
import 'package:customer_app/models/invoice.dart';

class _FakeApi implements HttpClientAdapter {
  _FakeApi(this.online);
  final bool online;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final body = options.path.contains('/api/customer/dashboard')
        ? {
            'success': true,
            'data': {
              'session': {'isOnline': online, 'ipAddress': '10.20.30.40', 'startTime': '2026-12-10T01:00:00Z'},
              'usage': {'download': 85899345920, 'upload': 12884901888},
              'invoice': {'unpaidCount': 2, 'totalUnpaid': 12250000, 'nextDueDate': '2026-12-25T00:00:00Z'},
            }
          }
        : <String, dynamic>{};
    return ResponseBody.fromString(jsonEncode(body), 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}
}

class _Invoices extends InvoiceProvider {
  _Invoices() {
    invoices = [
      Invoice(id: '1', invoiceNumber: 'INV-2026-12-0042', amount: 12250000, status: 'OVERDUE', dueDate: DateTime(2026, 12, 5), createdAt: DateTime(2026, 12, 1), invoiceType: 'MONTHLY'),
    ];
  }
  @override
  Future<void> load({bool force = false}) async {}
}

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
  });

  for (final online in [true, false]) {
    for (final w in [320.0, 360.0, 412.0, 600.0]) {
      for (final s in [1.0, 1.5, 2.0]) {
        for (final dark in [false, true]) {
          testWidgets('beranda Pelanggan ${online ? 'online' : 'offline'} utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
            ApiClient.instance.initForTest(_FakeApi(online));
            t.view.physicalSize = Size(w, 1400);
            t.view.devicePixelRatio = 1;
            addTearDown(t.view.reset);
            t.platformDispatcher.textScaleFactorTestValue = s;
            addTearDown(t.platformDispatcher.clearAllTestValues);
            await t.pumpWidget(MultiProvider(
              providers: [
                ChangeNotifierProvider<InvoiceProvider>(create: (_) => _Invoices()),
                ChangeNotifierProvider(create: (_) => DashboardProvider()),
                ChangeNotifierProvider(create: (_) => NotificationsProvider()),
                ChangeNotifierProvider(create: (_) => CompanyProvider()),
                ChangeNotifierProvider(create: (_) => PromoProvider()),
                ChangeNotifierProvider(create: (_) => ThemeController()),
                ChangeNotifierProvider(
                  create: (_) => AuthProvider()
                    ..status = AuthStatus.authenticated
                    ..customer = CustomerProfile.fromJson(const {
                      'id': 'u1',
                      'username': 'budi.santoso',
                      'name': 'Budi Santoso Wiryawan Kusumaningrat dari Perumahan Griya Melati',
                      'phone': '081234567890',
                      'status': 'active',
                      'customerId': '20250117',
                      'profile': {'id': 'p1', 'name': 'Fiber 30 Mbps Unlimited Keluarga', 'downloadSpeed': 30, 'uploadSpeed': 30, 'price': 200000},
                    }),
                ),
              ],
              child: MaterialApp(theme: dark ? AppTheme.dark() : AppTheme.light(), home: Scaffold(body: DashboardScreen(onNavigateToTab: (_) {}))),
            ));
            for (var i = 0; i < 6; i++) {
              await t.pump(const Duration(milliseconds: 300));
            }
            expect(find.textContaining('Budi'), findsWidgets);
            expect(t.takeException(), isNull);
            await t.pumpWidget(const SizedBox());
          });
        }
      }
    }
  }
}
