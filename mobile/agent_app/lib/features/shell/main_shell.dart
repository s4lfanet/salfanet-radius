import 'package:flutter/material.dart';

import '../../core/update/app_updater.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';
import '../dashboard/dashboard_screen.dart';
import '../more/more_screen.dart';
import '../sessions/sessions_screen.dart';
import '../balance/balance_screen.dart';
import '../vouchers/vouchers_screen.dart';

class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;
  final _generateSignal = ValueNotifier<int>(0);

  void _openTab(int i, {bool generate = false}) {
    setState(() => _index = i);
    if (generate) _generateSignal.value++;
  }

  @override
  void dispose() {
    _generateSignal.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      AppUpdater.checkOnLaunch(context);
    });
  }

  @override
  Widget build(BuildContext context) {
    return adaptiveNavScaffold(
      context: context,
      body: LazyIndexedStack(index: _index, children: [
        DashboardScreen(onOpenTab: _openTab),
        VouchersScreen(generateSignal: _generateSignal),
        const SessionsScreen(),
        const BalanceScreen(),
        const MoreScreen(),
      ]),
      index: _index,
      onSelected: (i) => setState(() => _index = i),
      destinations: const [
            NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard_rounded), label: 'Beranda'),
            NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), selectedIcon: Icon(Icons.confirmation_number_rounded), label: 'Voucher'),
            NavigationDestination(icon: Icon(Icons.wifi_outlined), selectedIcon: Icon(Icons.wifi_rounded), label: 'Sesi'),
            NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), selectedIcon: Icon(Icons.account_balance_wallet_rounded), label: 'Saldo'),
            NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view_rounded), label: 'Akun'),
          ],
    );
  }
}
