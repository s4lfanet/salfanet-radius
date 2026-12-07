import 'package:flutter/material.dart';

import '../../core/permissions/permission_guide.dart';
import '../../core/update/app_updater.dart';
import '../attendance/attendance_screen.dart';
import '../customers/customers_screen.dart';
import '../home/home_screen.dart';
import '../menu/menu_screen.dart';
import '../tickets/tickets_screen.dart';

/// Bottom navigation: Beranda, Absen, Tiket, Pelanggan, Menu. Screens stay alive while switching tabs.
class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  // Screens stay alive in the IndexedStack; they listen to this to reload when reopened.
  final ValueNotifier<int> _tab = ValueNotifier(0);
  int get _index => _tab.value;

  void _select(int i) {
    setState(() => _tab.value = i);
  }

  @override
  void dispose() {
    _tab.dispose();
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
    return Scaffold(
      body: SafeArea(
        child: IndexedStack(
          index: _index,
          children: [
            HomeScreen(onOpenTab: _select, selectedTab: _tab),
            AttendanceScreen(selectedTab: _tab),
            const TicketsScreen(),
            const CustomersScreen(),
            const MenuScreen(),
          ],
        ),
      ),
      bottomNavigationBar: MediaQuery(
        // Label bar bawah tetap muat 5 tab pada font sistem besar.
        data: MediaQuery.of(context).copyWith(textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.15)),
        child: NavigationBar(
        animationDuration: const Duration(milliseconds: 250),
        selectedIndex: _index,
        onDestinationSelected: _select,
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard_rounded), label: 'Beranda'),
          NavigationDestination(icon: Icon(Icons.fingerprint), selectedIcon: Icon(Icons.fingerprint), label: 'Absen'),
          NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), selectedIcon: Icon(Icons.confirmation_number), label: 'Tiket'),
          NavigationDestination(icon: Icon(Icons.people_outline), selectedIcon: Icon(Icons.people_alt), label: 'Pelanggan'),
          NavigationDestination(icon: Icon(Icons.menu), selectedIcon: Icon(Icons.menu_open), label: 'Menu'),
        ],
      ),
      ),
    );
  }
}
