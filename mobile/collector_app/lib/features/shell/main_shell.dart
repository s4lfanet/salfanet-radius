import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/permissions/permission_guide.dart';
import '../../core/update/app_updater.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';
import '../auth/auth_provider.dart';
import '../billing/billing_screen.dart';
import '../customers/customers_screen.dart';
import '../dashboard/dashboard_screen.dart';
import '../settlements/settlements_screen.dart';
import '../more/more_screen.dart';

class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;

  // Same four tabs as the web portal's bottom bar (Ringkasan, Tagihan,
  // Pelanggan, Isolir); the rest sits under Menu, as on the web.
  late final _tabs = <Widget>[
    DashboardScreen(onOpenTab: (i) => setState(() => _index = i)),
    const BillingScreen(),
    const CustomersScreen(),
    const SettlementsScreen(),
    const MoreScreen(),
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await AppUpdater.checkOnLaunch(context);
      // Setelah cek pembaruan: jelaskan izin yang belum diberikan.
      if (mounted) await maybeShowPermissionGuide(context);
    });
  }

  @override
  Widget build(BuildContext context) {
    context.watch<AuthProvider>();
    return adaptiveNavScaffold(
      context: context,
      body: LazyIndexedStack(index: _index, children: _tabs),
      index: _index,
      onSelected: (i) => setState(() => _index = i),
      destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard_rounded), label: 'Beranda'),
          NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long_rounded), label: 'Tagihan'),
          NavigationDestination(icon: Icon(Icons.people_alt_outlined), selectedIcon: Icon(Icons.people_alt_rounded), label: 'Pelanggan'),
          NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), selectedIcon: Icon(Icons.account_balance_wallet_rounded), label: 'Setoran'),
          NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view_rounded), label: 'Akun'),
        ],
    );
  }
}
