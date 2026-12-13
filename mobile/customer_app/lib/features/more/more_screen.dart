import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/feature_colors.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/update/app_updater.dart';
import '../auth/auth_provider.dart';
import '../referral/referral_screen.dart';
import '../renewal/renewal_screen.dart';
import '../speedtest/speedtest_screen.dart';
import '../suspend/suspend_screen.dart';
import '../topup/topup_screen.dart';
import '../upgrade/upgrade_screen.dart';
import 'guide_screen.dart';
import 'profile_screen.dart';

class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final customer = context.watch<AuthProvider>().customer;
    final scheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('Akun'), actions: [IconButton(tooltip: 'Keluar', icon: const Icon(Icons.logout_rounded), onPressed: () => confirmLogout(context))]),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: [
          if (customer != null)
            Card(
              child: InkWell(
                borderRadius: BorderRadius.circular(AppRadius.card),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const ProfileScreen()),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 24,
                        backgroundColor: scheme.primaryContainer,
                        child: Text(
                          customer.name.isNotEmpty ? customer.name[0].toUpperCase() : '?',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            color: scheme.onPrimaryContainer,
                          ),
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(customer.name, style: Theme.of(context).textTheme.titleMedium),
                            if (customer.customerId?.trim().isNotEmpty == true) ...[
                              const SizedBox(height: 2),
                              Text(
                                'ID ${customer.customerId}',
                                style: Theme.of(context).textTheme.bodySmall?.copyWith(color: scheme.onSurfaceVariant),
                              ),
                            ],
                          ],
                        ),
                      ),
                      Icon(Icons.chevron_right_rounded, color: scheme.onSurfaceVariant),
                    ],
                  ),
                ),
              ),
            ),
          const MenuSection(title: 'Langganan'),
          MenuGrid(
            children: [
              MenuTile(
                icon: Icons.event_repeat_rounded,
                color: FeatureColors.renewal.of(Theme.of(context).brightness),
                label: 'Perpanjang Langganan',
                hint: 'Tambah masa aktif paket Anda',
                onTap: () => _push(context, const RenewalScreen()),
              ),
              MenuTile(
                icon: Icons.trending_up_rounded,
                color: FeatureColors.upgrade.of(Theme.of(context).brightness),
                label: 'Upgrade / Ganti Paket',
                hint: 'Pindah ke paket internet lain',
                onTap: () => _push(context, const UpgradeScreen()),
              ),
              MenuTile(
                icon: Icons.pause_circle_outline_rounded,
                color: FeatureColors.suspend.of(Theme.of(context).brightness),
                label: 'Ajukan Suspend',
                hint: 'Jeda sementara saat Anda bepergian',
                onTap: () => _push(context, const SuspendScreen()),
              ),
            ],
          ),
          const SizedBox(height: 20),
          const MenuSection(title: 'Saldo & Reward'),
          MenuGrid(
            children: [
              MenuTile(
                icon: Icons.account_balance_wallet_rounded,
                color: FeatureColors.topup.of(Theme.of(context).brightness),
                label: 'Top Up Saldo',
                hint: 'Isi saldo lewat transfer atau e-wallet',
                onTap: () => _push(context, const TopupScreen()),
              ),
              MenuTile(
                icon: Icons.volunteer_activism_rounded,
                color: FeatureColors.referral.of(Theme.of(context).brightness),
                label: 'Ajak Teman',
                hint: 'Bagikan kode, dapat hadiah saldo',
                onTap: () => _push(context, const ReferralScreen()),
              ),
            ],
          ),
          const SizedBox(height: 20),
          const MenuSection(title: 'Alat Bantu'),
          MenuGrid(
            children: [
              MenuTile(
                icon: Icons.network_check_rounded,
                color: FeatureColors.speedtest.of(Theme.of(context).brightness),
                label: 'Speed Test',
                hint: 'Ukur kecepatan internet saat ini',
                onTap: () => _push(context, const SpeedtestScreen()),
              ),
              MenuTile(
                icon: Icons.menu_book_rounded,
                color: FeatureColors.ticket.of(Theme.of(context).brightness),
                label: 'Panduan',
                hint: 'Cara memakai tiap fitur aplikasi',
                onTap: () => _push(context, const GuideScreen()),
              ),
              MenuTile(
                icon: Icons.system_update_rounded,
                color: FeatureColors.suspend.of(Theme.of(context).brightness),
                label: 'Pembaruan Aplikasi',
                hint: 'Cek dan pasang versi terbaru',
                onTap: () => _push(context, const AppUpdateScreen()),
              ),
            ],
          ),
          const SizedBox(height: 20),
          const MenuSection(title: 'Tampilan'),
          Consumer<ThemeController>(
            builder: (context, theme, _) => SegmentedButton<ThemeMode>(
              segments: const [
                ButtonSegment(value: ThemeMode.system, label: Text('Ikuti HP'), icon: Icon(Icons.phone_android_rounded, size: 18)),
                ButtonSegment(value: ThemeMode.light, label: Text('Terang'), icon: Icon(Icons.light_mode_outlined, size: 18)),
                ButtonSegment(value: ThemeMode.dark, label: Text('Gelap'), icon: Icon(Icons.dark_mode_outlined, size: 18)),
              ],
              selected: {theme.mode},
              showSelectedIcon: false,
              onSelectionChanged: (s) => theme.set(s.first),
            ),
          ),
          const SizedBox(height: 28),
          OutlinedButton.icon(
            onPressed: () => confirmLogout(context),
            icon: Icon(Icons.logout_rounded, size: 18, color: scheme.error),
            label: Text('Keluar', style: TextStyle(color: scheme.error)),
            style: OutlinedButton.styleFrom(side: BorderSide(color: scheme.error.withValues(alpha: 0.5))),
          ),
          const SizedBox(height: 16),
          const AppVersionFooter(appName: 'Salfanet'),
        ],
      ),
    );
  }

  void _push(BuildContext context, Widget screen) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }

  static void confirmLogout(BuildContext context) {
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Keluar dari akun?'),
        content: const Text('Anda perlu masuk kembali untuk membuka tagihan dan pengaturan WiFi.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Batal')),
          FilledButton(
            onPressed: () {
              Navigator.pop(dialogContext);
              context.read<AuthProvider>().logout();
            },
            child: const Text('Keluar'),
          ),
        ],
      ),
    );
  }
}
