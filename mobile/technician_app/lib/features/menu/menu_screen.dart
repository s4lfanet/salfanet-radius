import 'package:flutter/material.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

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
  const _Page(this.title, this.child, {this.withLogout = false});
  final String title;
  final Widget child;
  final bool withLogout;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(title), actions: [
          if (withLogout) IconButton(tooltip: 'Keluar', icon: const Icon(Icons.logout_rounded), onPressed: () => AccountScreen.confirmLogout(context)),
        ]),
        body: SafeArea(child: child),
      );
}

/// Everything that is not a bottom tab, as a responsive icon grid.
class MenuScreen extends StatelessWidget {
  const MenuScreen({super.key});

  @override
  Widget build(BuildContext context) {
    void open(Widget page) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
    Widget item(IconData icon, String title, String hint, Widget page, {Tone tone = Tone.primary}) =>
        MenuTile(icon: icon, label: title, hint: hint, color: context.tone(tone), onTap: () => open(page));
    return ListView(
      padding: EdgeInsets.fromLTRB(Gap.page, Gap.page, Gap.page, Gap.page),
      children: [
        Text('Menu', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
        const MenuSection(title: 'Pekerjaan'),
        MenuGrid(children: [
          item(Icons.person_add_alt_1_outlined, 'Daftar pelanggan baru', 'Isi data, foto KTP, dan lokasi', const RegisterScreen(), tone: Tone.success),
          item(Icons.router_outlined, 'Tugas cabut ONT', 'Tugas dari admin', const OntScreen()),
          item(Icons.settings_input_antenna, 'Perangkat ONT (GenieACS)', 'Status, reboot, ganti Wi-Fi', const GenieacsScreen(), tone: Tone.accent),
          item(Icons.wifi_tethering, 'Jaringan', 'Online, offline, dan terisolir', const NetworkScreen(), tone: Tone.accent),
        ]),
        const MenuSection(title: 'Kepegawaian'),
        MenuGrid(children: [
          item(Icons.history, 'Riwayat absen', '14 hari terakhir', const _Page('Riwayat absen', HistoryScreen())),
          item(Icons.payments_outlined, 'Kasbon', 'Ajukan dan lihat sisa cicilan', const _Page('Kasbon', AdvanceScreen()), tone: Tone.warning),
        ]),
        const MenuSection(title: 'Akun'),
        MenuGrid(children: [
          item(Icons.notifications_outlined, 'Notifikasi', 'Tiket dan tugas yang masuk', const NotificationsScreen()),
          item(Icons.person_outline, 'Profil', 'Nama dan email', const ProfileScreen(), tone: Tone.violet),
          item(Icons.settings_outlined, 'Pengaturan', 'Server, tema, izin, keluar', const _Page('Pengaturan', AccountScreen(), withLogout: true), tone: Tone.neutral),
        ]),
      ],
    );
  }
}
