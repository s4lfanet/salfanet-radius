import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:provider/provider.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/update/app_updater.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/entity_tile.dart';
import 'package:permission_handler/permission_handler.dart';
import '../../core/location/tracking_controller.dart';
import '../attendance/attendance_screen.dart';
import '../auth/auth_provider.dart';
import '../auth/server_settings_screen.dart';
import '../collections/collections_screen.dart';
import '../isolir/isolir_screen.dart';
import '../notifications/notifications_screen.dart';
import '../ont/ont_screen.dart';
import '../proofs/proofs_screen.dart';
import '../settlements/settlements_screen.dart';

class _Item {
  const _Item(this.icon, this.tone, this.title, this.hint, {this.page, this.action});
  final IconData icon;
  final Tone tone;
  final String title;
  final String hint;
  final Widget? page;

  /// For rows that open a sheet or dialog instead of a page.
  final void Function(BuildContext context)? action;
}

/// Menu — the same pages the web portal keeps under its Menu (Setoran Saya,
/// Koleksi Saya, Bukti Transfer, Cabut ONT), with the account, app settings,
/// and a search box that finds any of them by name.
class MoreScreen extends StatefulWidget {
  const MoreScreen({super.key});

  @override
  State<MoreScreen> createState() => _MoreScreenState();
}

Future<void> confirmLogout(BuildContext context) async {
  final ok = await confirmAction(context, title: 'Keluar?', message: 'Anda harus masuk kembali untuk menagih.', confirmLabel: 'Keluar', destructive: true);
  if (ok && context.mounted) {
    final tracking = context.read<TrackingController>();
    final auth = context.read<AuthProvider>();
    await tracking.reset();
    await auth.logout();
  }
}

class _MoreScreenState extends State<MoreScreen> {
  String _query = '';

  List<(String, List<_Item>)> _sections() => [
        (
          'Pekerjaan',
          [
            const _Item(Icons.fingerprint_rounded, Tone.success, 'Absensi', 'Absen masuk dan pulang, istirahat', page: AttendancePage()),
            const _Item(Icons.account_balance_wallet_outlined, Tone.warning, 'Setoran Saya', 'Uang tagihan yang harus disetor ke admin', page: SettlementsScreen()),
            const _Item(Icons.person_off_outlined, Tone.danger, 'Pelanggan Terisolir', 'Daftar isolir dan kirim link bayar', page: IsolirScreen()),
            const _Item(Icons.history_rounded, Tone.success, 'Koleksi Saya', 'Riwayat 6 bulan dan transaksi terbaru', page: CollectionsScreen()),
            const _Item(Icons.receipt_outlined, Tone.primary, 'Bukti Transfer', 'Foto bukti transfer dari pelanggan', page: ProofsScreen()),
            const _Item(Icons.router_outlined, Tone.danger, 'Cabut ONT', 'Tugas pencabutan perangkat dari admin', page: OntScreen()),
          ],
        ),
        (
          'Akun',
          [
            const _Item(Icons.notifications_outlined, Tone.neutral, 'Notifikasi', 'Info yang masuk ke akun Anda', page: NotificationsScreen()),
            _Item(Icons.battery_saver_outlined, Tone.neutral, 'Berjalan di latar belakang', 'Agar pelacakan shift tidak dimatikan sistem', action: (_) => Permission.ignoreBatteryOptimizations.request()),
            _Item(Icons.location_off_outlined, Tone.neutral, 'Cabut persetujuan pelacakan', 'Pelacakan lokasi saat shift berhenti', action: _revokeConsent),
            _Item(Icons.system_update_rounded, Tone.primary, 'Pembaruan Aplikasi', 'Versi terpasang dan update APK', page: const AppUpdateScreen()),
          ],
        ),
        (
          'Pengaturan',
          [
            _Item(Icons.dns_outlined, Tone.neutral, 'Server', ApiClient.instance.baseUrl, page: const ServerSettingsScreen()),
            _Item(Icons.dark_mode_outlined, Tone.neutral, 'Tema', 'Ikuti sistem, terang, atau gelap', action: _themeSheet),
          ],
        ),
      ];

  Future<void> _revokeConsent(BuildContext context) async {
    final ok = await confirmAction(
      context,
      title: 'Cabut persetujuan?',
      message: 'Pelacakan lokasi berhenti. Admin tidak lagi melihat posisi Anda selama shift.',
      confirmLabel: 'Cabut persetujuan',
      destructive: true,
    );
    if (!ok || !context.mounted) return;
    final tracking = context.read<TrackingController>();
    final done = await runAction(context, () async {
      await ApiClient.instance.delete('/api/tracking/consent');
    }, success: 'Persetujuan dicabut');
    if (done) await tracking.sync();
  }

  void _open(BuildContext context, _Item item) {
    if (item.action != null) {
      item.action!(context);
    } else if (item.page != null) {
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => item.page!));
    }
  }

  Widget _tile(BuildContext context, _Item item) => MenuTile(
        icon: item.icon,
        label: item.title,
        hint: item.hint,
        color: context.tone(item.tone),
        onTap: () => _open(context, item),
      );

  Widget _heading(BuildContext context, String text) => Padding(
        padding: const EdgeInsets.only(left: 2, top: Gap.md, bottom: Gap.sm),
        child: Text(text, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: context.colors.onSurfaceVariant)),
      );

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final sections = _sections();
    final q = _query.trim().toLowerCase();

    final children = <Widget>[];
    if (q.isNotEmpty) {
      final hits = [
        for (final (section, items) in sections)
          for (final it in items)
            if ('${it.title} ${it.hint} $section'.toLowerCase().contains(q)) (section, it),
      ];
      if (hits.isEmpty) {
        children.add(Padding(
          padding: const EdgeInsets.only(top: Gap.xl),
          child: Column(
            children: [
              Icon(Icons.search_off_rounded, size: 40, color: context.colors.outline),
              const SizedBox(height: Gap.sm),
              Text('Menu "${_query.trim()}" tidak ditemukan', style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: Gap.xs),
              Text('Coba nama lain, mis. setoran, bukti, ONT.', style: TextStyle(color: context.colors.onSurfaceVariant)),
            ],
          ),
        ));
      } else {
        children.add(_heading(context, '${hits.length} menu ditemukan'));
        children.add(MenuGrid(children: [for (final (_, it) in hits) _tile(context, it)]));
      }
    } else {
      children.add(Card(
        child: ListTile(
          leading: CircleAvatar(
            backgroundColor: context.colors.primaryContainer,
            child: Text(
              (user?.name.isNotEmpty == true ? user!.name[0] : '?').toUpperCase(),
              style: TextStyle(fontWeight: FontWeight.w800, color: context.colors.onPrimaryContainer),
            ),
          ),
          title: Text(user?.name ?? '-', style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Text([user?.username, user?.scopeLabel].whereType<String>().where((s) => s.isNotEmpty).join(' · ')),
        ),
      ));
      for (final (section, items) in sections) {
        children.add(MenuSection(title: section));
        children.add(MenuGrid(children: [for (final it in items) _tile(context, it)]));
      }
      children
        ..add(_heading(context, 'Sesi'))
        ..add(EntityTile(
          icon: Icons.logout_rounded,
          tone: Tone.danger,
          title: 'Keluar',
          subtitle: 'Akhiri sesi di perangkat ini',
          onTap: () => confirmLogout(context),
        ))
        ..add(const SizedBox(height: Gap.lg))
        ..add(FutureBuilder<PackageInfo>(
          future: PackageInfo.fromPlatform(),
          builder: (_, s) => Center(
            child: Text(
              'Salfanet Kolektor v${s.data?.version ?? '-'} (${s.data?.buildNumber ?? '-'})',
              style: TextStyle(fontSize: 11.5, color: context.colors.outline),
            ),
          ),
        ));
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Akun'), actions: [IconButton(tooltip: 'Keluar', icon: const Icon(Icons.logout_rounded), onPressed: () => confirmLogout(context))]),
      body: Column(
        children: [
          SearchField(hint: 'Cari menu, mis. setoran, bukti, ONT', onChanged: (v) => setState(() => _query = v)),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(Gap.page, Gap.md, Gap.page, Gap.page),
              children: children,
            ),
          ),
        ],
      ),
    );
  }

  static void _themeSheet(BuildContext context) {
    final theme = context.read<ThemeController>();
    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final m in [(ThemeMode.system, 'Ikuti sistem'), (ThemeMode.light, 'Terang'), (ThemeMode.dark, 'Gelap')])
              ListTile(
                leading: Icon(theme.mode == m.$1 ? Icons.radio_button_checked : Icons.radio_button_off, color: context.colors.primary),
                title: Text(m.$2),
                onTap: () {
                  theme.set(m.$1);
                  Navigator.pop(ctx);
                },
              ),
          ],
        ),
      ),
    );
  }
}
