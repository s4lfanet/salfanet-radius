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
    Widget item(IconData icon, String title, String hint, Widget page, {Tone tone = Tone.primary}) => Padding(
          padding: const EdgeInsets.only(bottom: Gap.sm),
          child: Card(
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => open(page),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 64),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Gap.md, vertical: Gap.sm + 2),
                  child: Row(children: [
                    RoleIconTile(icon: icon, color: context.tone(tone), size: 42),
                    const SizedBox(width: Gap.md),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 2),
                        Text(hint, style: TextStyle(fontSize: 12.5, color: context.colors.onSurfaceVariant)),
                      ]),
                    ),
                    Icon(Icons.chevron_right_rounded, color: context.colors.onSurfaceVariant),
                  ]),
                ),
              ),
            ),
          ),
        );
    Widget heading(String t) => Padding(
          padding: const EdgeInsets.only(top: Gap.lg, bottom: Gap.sm, left: 2),
          child: Text(t, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
        );
    return ListView(
      padding: const EdgeInsets.all(Gap.page),
      children: [
        Text('Menu', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
        heading('Pekerjaan'),
        item(Icons.person_add_alt_1_outlined, 'Daftar pelanggan baru', 'Isi data, foto KTP, dan lokasi', const RegisterScreen(), tone: Tone.success),
        item(Icons.router_outlined, 'Tugas cabut ONT', 'Tugas dari admin', const OntScreen()),
        item(Icons.settings_input_antenna, 'Perangkat ONT (GenieACS)', 'Status, reboot, ganti Wi-Fi', const GenieacsScreen(), tone: Tone.accent),
        item(Icons.wifi_tethering, 'Jaringan', 'Online, offline, dan terisolir', const NetworkScreen(), tone: Tone.accent),
        heading('Kepegawaian'),
        item(Icons.history, 'Riwayat absen', '14 hari terakhir', const _Page('Riwayat absen', HistoryScreen())),
        item(Icons.payments_outlined, 'Kasbon', 'Ajukan dan lihat sisa cicilan', const _Page('Kasbon', AdvanceScreen()), tone: Tone.warning),
        heading('Akun'),
        item(Icons.notifications_outlined, 'Notifikasi', 'Tiket dan tugas yang masuk', const NotificationsScreen()),
        item(Icons.person_outline, 'Profil', 'Nama dan email', const ProfileScreen(), tone: Tone.violet),
        item(Icons.settings_outlined, 'Pengaturan', 'Server, tema, izin, keluar', const _Page('Pengaturan', AccountScreen()), tone: Tone.neutral),
      ],
    );
  }
}
