import 'package:flutter/material.dart';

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
  int _index = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) AppUpdater.checkOnLaunch(context);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: IndexedStack(
          index: _index,
          children: [
            HomeScreen(onOpenTab: (i) => setState(() => _index = i)),
            const AttendanceScreen(),
            const TicketsScreen(),
            const CustomersScreen(),
            const MenuScreen(),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Beranda'),
          NavigationDestination(icon: Icon(Icons.fingerprint), label: 'Absen'),
          NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), label: 'Tiket'),
          NavigationDestination(icon: Icon(Icons.people_outline), label: 'Pelanggan'),
          NavigationDestination(icon: Icon(Icons.menu), label: 'Menu'),
        ],
      ),
    );
  }
}
