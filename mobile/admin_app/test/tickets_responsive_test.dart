// Layar Tiket Admin dengan data contoh (adapter HTTP palsu, hanya di tes) pada lebar sempit dan teks besar.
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
import 'package:admin_app/features/tickets/ticket_list_screen.dart';
import 'package:admin_app/features/tickets/ticket_provider.dart';
import 'package:admin_app/models/admin_user.dart';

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
    ApiClient.instance.initForTest(_FakeApi((path) => [
          {'id': '1', 'ticketNumber': 'TKT-0412', 'subject': 'Internet putus sejak pagi, lampu LOS merah dan modem tidak menyala sama sekali', 'description': 'Mati total', 'priority': 'HIGH', 'status': 'IN_PROGRESS', 'customerName': _nama, 'customerPhone': '081234567890', 'createdAt': '2026-12-10T02:00:00Z', 'category': {'name': 'Gangguan jaringan', 'color': '#B45309'}, '_count': {'messages': 4}, 'assignedToName': 'Andi Teknisi Lapangan Utara', 'assignedToId': 'u1'},
          {'id': '2', 'ticketNumber': 'TKT-0398', 'subject': 'Ganti kata sandi WiFi', 'description': '', 'priority': 'LOW', 'status': 'OPEN', 'customerName': 'Siti Aminah', 'customerPhone': '0812', 'createdAt': '2026-12-09T02:00:00Z'},
        ]));
  });

  for (final w in [320.0, 360.0, 412.0, 600.0]) {
    for (final s in [1.0, 1.5, 2.0]) {
      for (final dark in [false, true]) {
        testWidgets('tiket Admin dengan data utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
          t.view.physicalSize = Size(w, 900);
          t.view.devicePixelRatio = 1;
          addTearDown(t.view.reset);
          t.platformDispatcher.textScaleFactorTestValue = s;
          addTearDown(t.platformDispatcher.clearAllTestValues);
          await t.pumpWidget(ChangeNotifierProvider(create: (_) => AuthProvider()..user = AdminUser(id: '1', username: 'admin', name: 'Rina Kartika', role: 'SUPER_ADMIN'), child: ChangeNotifierProvider(create: (_) => TicketProvider(), child: MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const TicketListScreen()))));
          await t.pumpAndSettle();
          expect(find.textContaining('Ganti kata sandi'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
