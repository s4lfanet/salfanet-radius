import 'package:flutter/material.dart';

import '../../core/permissions/permission_guide.dart';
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
    if (generate) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _index == i) _generateSignal.value++;
      });
    }
  }

  @override
  void dispose() {
    _generateSignal.dispose();
    super.dispose();
  }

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
    return adaptiveNavScaffold(
      context: context,
      body: LazyIndexedStack(index: _index, children: [
        DashboardScreen(onOpenTab: _openTab),
        VouchersScreen(generateSignal: _generateSignal),
        const _TransactionsScreen(),
        const BalanceScreen(),
        const MoreScreen(),
      ]),
      index: _index,
      onSelected: (i) => setState(() => _index = i),
      destinations: const [
            NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard_rounded), label: 'Beranda'),
            NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), selectedIcon: Icon(Icons.confirmation_number_rounded), label: 'Voucher'),
            NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long_rounded), label: 'Transaksi'),
            NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), selectedIcon: Icon(Icons.account_balance_wallet_rounded), label: 'Saldo'),
            NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view_rounded), label: 'Akun'),
          ],
    );
  }
}

class _TransactionsScreen extends StatelessWidget {
  const _TransactionsScreen();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Transaksi')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.receipt_long_outlined),
                  title: const Text('Riwayat Penjualan'),
                  subtitle: const Text('Lihat voucher terjual dan statusnya'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
                    builder: (_) => const VouchersScreen(initialStatus: 'SOLD'),
                  )),
                ),
                const Divider(height: 1, indent: 56),
                ListTile(
                  leading: const Icon(Icons.wifi_outlined),
                  title: const Text('Sesi Aktif'),
                  subtitle: const Text('Lihat voucher yang sedang dipakai'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
                    builder: (_) => const SessionsScreen(),
                  )),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
