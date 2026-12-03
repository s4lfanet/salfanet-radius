import 'package:flutter/material.dart';

import '../../core/update/app_updater.dart';
import '../account/account_screen.dart';
import '../advance/advance_screen.dart';
import '../attendance/attendance_screen.dart';
import '../history/history_screen.dart';
import '../tickets/tickets_screen.dart';

/// Bottom navigation: Absen, Tiket, Riwayat, Kasbon, Akun. Screens stay alive while switching tabs.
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
          children: const [
            AttendanceScreen(),
            TicketsScreen(),
            HistoryScreen(),
            AdvanceScreen(),
            AccountScreen(),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.fingerprint), label: 'Absen'),
          NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), label: 'Tiket'),
          NavigationDestination(icon: Icon(Icons.history), label: 'Riwayat'),
          NavigationDestination(icon: Icon(Icons.payments_outlined), label: 'Kasbon'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'Akun'),
        ],
      ),
    );
  }
}
