@Tags(['screenshots'])
library;

// Tangkapan layar nyata untuk tinjauan UI (docs/flutter-ui-refinement/screenshots/apps).
// Hanya dijalankan oleh workflow ui-screenshots dengan --update-goldens; build biasa mengecualikan tag ini.

import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'package:customer_app/core/theme/app_theme.dart';
import 'package:customer_app/core/theme/feature_colors.dart';
import 'package:customer_app/core/theme/theme_controller.dart';
import 'package:customer_app/core/widgets/state_views.dart';
import 'package:customer_app/features/auth/auth_provider.dart';
import 'package:customer_app/features/more/more_screen.dart';
import 'package:customer_app/features/invoices/invoice_provider.dart';
import 'package:customer_app/features/invoices/invoices_screen.dart';
import 'package:customer_app/features/tickets/ticket_provider.dart';
import 'package:customer_app/features/tickets/tickets_screen.dart';
import 'package:customer_app/models/invoice.dart';
import 'package:customer_app/models/ticket.dart';
import 'package:customer_app/models/customer.dart';

/// Font asli aplikasi dan ikon Material, supaya tangkapan layar terbaca (bukan kotak font uji).
Future<void> _loadFonts() async {
  final jakarta = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
  await jakarta.load();
  final root = Platform.environment['FLUTTER_ROOT'];
  final icons = File('$root/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
  if (root != null && icons.existsSync()) {
    final bytes = icons.readAsBytesSync();
    final loader = FontLoader('MaterialIcons')..addFont(Future.value(ByteData.view(bytes.buffer)));
    await loader.load();
  }
}

void _size(WidgetTester t, double w, double h) {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

/// Data contoh hanya untuk tangkapan layar; pemuatan dari API dimatikan.
class _FakeTickets extends TicketProvider {
  _FakeTickets(List<Ticket> items) {
    tickets = items;
  }
  @override
  Future<void> loadTickets() async {}
}

class _FakeInvoices extends InvoiceProvider {
  _FakeInvoices(List<Invoice> items) {
    invoices = items;
  }
  @override
  Future<void> load({bool force = false}) async {}
}

void main() {
  setUpAll(() async {
    await _loadFonts();
    await initializeDateFormatting('id_ID');
    // Tanpa ini tes mode desktop menggambar sorotan fokus papan ketik pada tombol pertama.
    FocusManager.instance.highlightStrategy = FocusHighlightStrategy.alwaysTouch;
  });

  for (final mode in ['terang', 'gelap']) {
    testWidgets('menu $mode', (t) async {
      _size(t, 360, 2600);
      final theme = mode == 'gelap' ? AppTheme.dark() : AppTheme.light();
      await t.pumpWidget(MultiProvider(
        providers: [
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
          ChangeNotifierProvider(create: (_) => ThemeController()),
        ],
        child: MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: const MoreScreen()),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/customer_menu_$mode.png'));
    });
  }

  for (final mode in ['terang', 'gelap']) {
    testWidgets('status layar $mode', (t) async {
      _size(t, 360, 1100);
      final theme = mode == 'gelap' ? AppTheme.dark() : AppTheme.light();
      await t.pumpWidget(MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: theme,
        home: Scaffold(
          appBar: AppBar(title: const Text('Tiket')),
          body: Column(children: [
            const SizedBox(height: 300, child: AppEmptyState(icon: Icons.confirmation_number_outlined, accent: FeatureColors.ticket, title: 'Belum ada tiket', message: 'Laporkan gangguan dan kami tindak lanjuti.', action: null)),
            SizedBox(height: 300, child: AppErrorState(message: 'Tidak bisa memuat data. Periksa koneksi lalu coba lagi.', onRetry: () {})),
            const Padding(padding: EdgeInsets.all(16), child: Row(children: [Expanded(child: StatBlock(label: 'Unduh', value: '30 Mbps')), Expanded(child: StatBlock(label: 'Unggah', value: '30 Mbps'))])),
          ]),
        ),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/customer_status_$mode.png'));
    });
  }

  for (final mode in ['terang', 'gelap']) {
    testWidgets('tiket $mode', (t) async {
      FocusManager.instance.highlightStrategy = FocusHighlightStrategy.alwaysTouch;
      _size(t, 360, 900);
      final theme = mode == 'gelap' ? AppTheme.dark() : AppTheme.light();
      final now = DateTime(2026, 12, 10, 9, 30);
      await t.pumpWidget(ChangeNotifierProvider<TicketProvider>(
        create: (_) => _FakeTickets([
          Ticket(id: '1', ticketNumber: 'TKT-0412', subject: 'Internet putus sejak pagi, lampu LOS merah', description: 'Mati total', status: 'IN_PROGRESS', priority: 'HIGH', createdAt: now, category: const TicketCategory(id: 'c', name: 'Gangguan'), assignedToName: 'Andi Teknisi', isAssigned: true),
          Ticket(id: '2', ticketNumber: 'TKT-0398', subject: 'Minta ganti kata sandi WiFi', description: '', status: 'OPEN', priority: 'LOW', createdAt: now),
          Ticket(id: '3', ticketNumber: 'TKT-0371', subject: 'Kecepatan lambat malam hari', description: '', status: 'RESOLVED', priority: 'MEDIUM', createdAt: now, resolvedAt: now),
        ]),
        child: MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: const TicketsScreen()),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/customer_tiket_$mode.png'));
    });
  }

  for (final mode in ['terang', 'gelap']) {
    testWidgets('tagihan $mode', (t) async {
      FocusManager.instance.highlightStrategy = FocusHighlightStrategy.alwaysTouch;
      _size(t, 360, 900);
      final theme = mode == 'gelap' ? AppTheme.dark() : AppTheme.light();
      final d = DateTime(2026, 12, 10);
      await t.pumpWidget(ChangeNotifierProvider<InvoiceProvider>(
        create: (_) => _FakeInvoices([
          Invoice(id: '1', invoiceNumber: 'INV-2026-12-0042', amount: 200000, status: 'OVERDUE', dueDate: DateTime(2026, 12, 5), createdAt: d, invoiceType: 'MONTHLY', profileName: 'Fiber 30 Mbps'),
          Invoice(id: '2', invoiceNumber: 'INV-2026-11-0042', amount: 200000, status: 'PAID', dueDate: DateTime(2026, 11, 5), paidAt: DateTime(2026, 11, 3), createdAt: d, invoiceType: 'MONTHLY', profileName: 'Fiber 30 Mbps', paymentSource: 'COLLECTOR'),
          Invoice(id: '3', invoiceNumber: 'INV-2026-10-0042', amount: 200000, status: 'PENDING', dueDate: DateTime(2026, 12, 25), createdAt: d, invoiceType: 'MONTHLY', manualPaymentStatus: 'PENDING', manualPaymentBank: 'BCA'),
        ]),
        child: MaterialApp(debugShowCheckedModeBanner: false, theme: theme, home: const InvoicesScreen()),
      ));
      await t.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('screenshots/customer_tagihan_$mode.png'));
    });
  }
}
