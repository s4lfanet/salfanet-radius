import 'package:flutter/material.dart';
import '../../core/permissions/permission_guide.dart';
import '../../core/update/app_updater.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';
import '../dashboard/dashboard_screen.dart';
import '../invoices/invoices_screen.dart';
import '../more/more_screen.dart';
import '../hub/hub_screens.dart';

class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;
  late final List<Widget> _screens;

  void _goToTab(int index) => setState(() => _index = index);

  @override
  void initState() {
    super.initState();
    _screens = [
      DashboardScreen(onNavigateToTab: _goToTab),
      const InvoicesScreen(),
      const PackageHubScreen(),
      const HelpHubScreen(),
      const MoreScreen(),
    ];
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
      body: LazyIndexedStack(index: _index, children: _screens),
      index: _index,
      onSelected: _goToTab,
      destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Beranda'),
          NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long), label: 'Tagihan'),
          NavigationDestination(icon: Icon(Icons.inventory_2_outlined), selectedIcon: Icon(Icons.inventory_2_rounded), label: 'Paket'),
          NavigationDestination(icon: Icon(Icons.help_outline_rounded), selectedIcon: Icon(Icons.help_rounded), label: 'Bantuan'),
          NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: 'Akun'),
        ],
    );
  }
}
