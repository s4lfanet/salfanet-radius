import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';
import '../account/account_screen.dart';
import '../advance/advance_screen.dart';
import '../genieacs/genieacs_screen.dart';
import '../history/history_screen.dart';
import '../network/network_screen.dart';
import '../notifications/notifications_screen.dart';
import '../ont/ont_screen.dart';
import '../profile/profile_screen.dart';
import '../register/register_screen.dart';

/// A tab screen shown as its own page, with a back button.
class _Page extends StatelessWidget {
  const _Page(this.title, this.child);
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(title)), body: SafeArea(child: child));
}

/// Everything that is not a bottom tab.
class MenuScreen extends StatelessWidget {
  const MenuScreen({super.key});

  @override
  Widget build(BuildContext context) {
    void open(Widget page) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
    Widget item(IconData icon, String title, String hint, Widget page) => ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(icon),
          title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
          subtitle: Text(hint),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => open(page),
        );
    Widget heading(String t) => Padding(
          padding: const EdgeInsets.only(top: Gap.md, bottom: Gap.xs),
          child: Text(t, style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800)),
        );
    return ListView(
      padding: const EdgeInsets.all(Gap.page),
      children: [
        Text('Menu', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
        heading('Pekerjaan'),
        item(Icons.person_add_alt_1_outlined, 'Daftar pelanggan baru', 'Isi data, foto KTP, dan lokasi', const RegisterScreen()),
        item(Icons.router_outlined, 'Tugas cabut ONT', 'Tugas dari admin', const OntScreen()),
        item(Icons.settings_input_antenna, 'Perangkat ONT (GenieACS)', 'Status, reboot, ganti Wi-Fi', const GenieacsScreen()),
        item(Icons.wifi_tethering, 'Jaringan', 'Online, offline, dan terisolir', const NetworkScreen()),
        heading('Kepegawaian'),
        item(Icons.history, 'Riwayat absen', '14 hari terakhir', const _Page('Riwayat absen', HistoryScreen())),
        item(Icons.payments_outlined, 'Kasbon', 'Ajukan dan lihat sisa cicilan', const _Page('Kasbon', AdvanceScreen())),
        heading('Akun'),
        item(Icons.notifications_outlined, 'Notifikasi', 'Tiket dan tugas yang masuk', const NotificationsScreen()),
        item(Icons.person_outline, 'Profil', 'Nama dan email', const ProfileScreen()),
        item(Icons.settings_outlined, 'Pengaturan', 'Server, tema, izin, keluar', const _Page('Pengaturan', AccountScreen())),
      ],
    );
  }
}
