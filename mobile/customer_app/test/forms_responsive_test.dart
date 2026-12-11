// Form Buat Tiket dan Top Up Saldo Pelanggan pada lebar sempit dan teks besar (adapter HTTP palsu, hanya di tes).
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'package:customer_app/core/api/api_client.dart';
import 'package:customer_app/core/theme/app_theme.dart';
import 'package:customer_app/core/theme/theme_controller.dart';
import 'package:customer_app/features/auth/auth_provider.dart';
import 'package:customer_app/features/dashboard/dashboard_provider.dart';
import 'package:customer_app/features/tickets/create_ticket_screen.dart';
import 'package:customer_app/features/tickets/ticket_provider.dart';
import 'package:customer_app/features/topup/topup_provider.dart';
import 'package:customer_app/features/topup/topup_screen.dart';
import 'package:customer_app/models/customer.dart';
import 'package:customer_app/models/ticket.dart';

class _FakeApi implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    return ResponseBody.fromString(jsonEncode(<String, dynamic>{}), 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}
}

class _Tickets extends TicketProvider {
  _Tickets() {
    categories = const [TicketCategory(id: 'c1', name: 'Gangguan jaringan dan perangkat di rumah pelanggan'), TicketCategory(id: 'c2', name: 'Tagihan')];
  }
  @override
  Future<void> loadCategories() async {}
}

void main() {
  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
    ApiClient.instance.initForTest(_FakeApi());
  });

  Widget app(bool dark, Widget home) => MultiProvider(
        providers: [
          ChangeNotifierProvider<TicketProvider>(create: (_) => _Tickets()),
          ChangeNotifierProvider(create: (_) => TopupProvider()),
          ChangeNotifierProvider(create: (_) => DashboardProvider()),
          ChangeNotifierProvider(create: (_) => ThemeController()),
          ChangeNotifierProvider(
            create: (_) => AuthProvider()
              ..status = AuthStatus.authenticated
              ..customer = CustomerProfile.fromJson(const {
                'id': 'u1',
                'username': 'budi.santoso',
                'name': 'Budi Santoso Wiryawan Kusumaningrat',
                'phone': '081234567890',
                'status': 'active',
                'customerId': '20250117',
                'address': 'Jl. Melati Indah Blok C nomor 12, RT 03/RW 04, Perumahan Griya Melati',
                'profile': {'id': 'p1', 'name': 'Fiber 30 Mbps', 'downloadSpeed': 30, 'uploadSpeed': 30, 'price': 200000},
              }),
          ),
        ],
        child: MaterialApp(theme: dark ? AppTheme.dark() : AppTheme.light(), home: home),
      );

  for (final layar in ['buat tiket', 'top up']) {
    for (final w in [320.0, 360.0, 412.0, 600.0]) {
      for (final s in [1.0, 1.5, 2.0]) {
        for (final dark in [false, true]) {
          testWidgets('form $layar utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
            t.view.physicalSize = Size(w, 1000);
            t.view.devicePixelRatio = 1;
            addTearDown(t.view.reset);
            t.platformDispatcher.textScaleFactorTestValue = s;
            addTearDown(t.platformDispatcher.clearAllTestValues);
            await t.pumpWidget(app(dark, layar == 'top up' ? const TopupScreen() : const CreateTicketScreen()));
            for (var i = 0; i < 5; i++) {
              await t.pump(const Duration(milliseconds: 300));
            }
            expect(t.takeException(), isNull);
            await t.pumpWidget(const SizedBox());
          });
        }
      }
    }
  }
}
