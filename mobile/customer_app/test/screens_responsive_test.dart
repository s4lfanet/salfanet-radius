// Layar Pelanggan dirender pada lebar dan skala teks ekstrem; gagal bila ada overflow atau exception layout.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'package:customer_app/core/theme/app_theme.dart';
import 'package:customer_app/core/theme/theme_controller.dart';
import 'package:customer_app/features/auth/auth_provider.dart';
import 'package:customer_app/features/invoices/invoice_provider.dart';
import 'package:customer_app/features/invoices/invoices_screen.dart';
import 'package:customer_app/features/more/more_screen.dart';
import 'package:customer_app/features/tickets/ticket_provider.dart';
import 'package:customer_app/features/tickets/tickets_screen.dart';
import 'package:customer_app/models/customer.dart';
import 'package:customer_app/models/invoice.dart';
import 'package:customer_app/models/ticket.dart';

class _Tickets extends TicketProvider {
  _Tickets() {
    tickets = [
      Ticket(id: '1', ticketNumber: 'TKT-0412', subject: 'Internet putus sejak pagi, lampu LOS merah dan modem tidak menyala sama sekali', description: 'Mati total', status: 'IN_PROGRESS', priority: 'HIGH', createdAt: DateTime(2026, 12, 10), category: const TicketCategory(id: 'c', name: 'Gangguan'), assignedToName: 'Andi Teknisi', isAssigned: true),
      Ticket(id: '2', ticketNumber: 'TKT-0371', subject: 'Kecepatan lambat', description: '', status: 'RESOLVED', priority: 'LOW', createdAt: DateTime(2026, 12, 10), resolvedAt: DateTime(2026, 12, 10)),
    ];
  }
  @override
  Future<void> loadTickets() async {}
}

class _Invoices extends InvoiceProvider {
  _Invoices() {
    invoices = [
      Invoice(id: '1', invoiceNumber: 'INV-2026-12-0042', amount: 1250000, status: 'OVERDUE', dueDate: DateTime(2026, 12, 5), createdAt: DateTime(2026, 12, 1), invoiceType: 'MONTHLY'),
      Invoice(id: '2', invoiceNumber: 'INV-2026-11-0042', amount: 200000, status: 'PAID', dueDate: DateTime(2026, 11, 5), paidAt: DateTime(2026, 11, 3), createdAt: DateTime(2026, 11, 1), invoiceType: 'MONTHLY', paymentSource: 'COLLECTOR'),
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

  Widget app(String layar, bool dark) {
    final home = switch (layar) {
      'tiket' => const TicketsScreen(),
      'tagihan' => const InvoicesScreen(),
      _ => const MoreScreen(),
    };
    return MultiProvider(
      providers: [
        ChangeNotifierProvider<TicketProvider>(create: (_) => _Tickets()),
        ChangeNotifierProvider<InvoiceProvider>(create: (_) => _Invoices()),
        ChangeNotifierProvider(create: (_) => ThemeController()),
        ChangeNotifierProvider(
          create: (_) => AuthProvider()
            ..status = AuthStatus.authenticated
            ..customer = CustomerProfile.fromJson(const {
              'id': 'u1',
              'username': 'budi.santoso',
              'name': 'Budi Santoso Wiryawan',
              'phone': '081234567890',
              'status': 'active',
              'customerId': '20250117',
              'profile': {'id': 'p1', 'name': 'Fiber 30 Mbps', 'downloadSpeed': 30, 'uploadSpeed': 30, 'price': 200000},
            }),
        ),
      ],
      child: MaterialApp(theme: dark ? AppTheme.dark() : AppTheme.light(), home: home),
    );
  }

  for (final layar in ['menu', 'tiket', 'tagihan']) {
    for (final w in [320.0, 360.0, 412.0, 600.0]) {
      for (final s in [1.0, 1.5, 2.0]) {
        for (final dark in [false, true]) {
          testWidgets('$layar utuh pada ${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}', (t) async {
            t.view.physicalSize = Size(w, 900);
            t.view.devicePixelRatio = 1;
            addTearDown(t.view.reset);
            t.platformDispatcher.textScaleFactorTestValue = s;
            addTearDown(t.platformDispatcher.clearAllTestValues);
            await t.pumpWidget(app(layar, dark));
            await t.pumpAndSettle();
            expect(t.takeException(), isNull);
          });
        }
      }
    }
  }
}
