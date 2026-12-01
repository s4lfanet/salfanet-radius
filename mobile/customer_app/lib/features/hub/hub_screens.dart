import 'package:flutter/material.dart';

import '../../core/theme/feature_colors.dart';
import '../more/guide_screen.dart';
import '../renewal/renewal_screen.dart';
import '../speedtest/speedtest_screen.dart';
import '../suspend/suspend_screen.dart';
import '../tickets/tickets_screen.dart';
import '../topup/topup_screen.dart';
import '../upgrade/upgrade_screen.dart';
import '../wifi/wifi_screen.dart';

class _HubItem {
  const _HubItem(this.icon, this.accent, this.title, this.subtitle, this.page);
  final IconData icon;
  final FeatureAccent accent;
  final String title;
  final String subtitle;
  final Widget page;
}

class _HubBody extends StatelessWidget {
  const _HubBody({
    required this.title,
    required this.intro,
    required this.items,
  });
  final String title;
  final String intro;
  final List<_HubItem> items;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: LayoutBuilder(
        builder: (context, c) {
          final cols = c.maxWidth >= 840 ? 3 : (c.maxWidth >= 600 ? 2 : 1);
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              Padding(
                padding: const EdgeInsets.only(left: 4, bottom: 12),
                child: Text(
                  intro,
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final item in items)
                    SizedBox(
                      width: (c.maxWidth - 32 - (cols - 1) * 8) / cols,
                      child: _HubCard(item: item),
                    ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }
}

class _HubCard extends StatelessWidget {
  const _HubCard({required this.item});
  final _HubItem item;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => Navigator.of(
          context,
        ).push(MaterialPageRoute(builder: (_) => item.page)),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
          child: Row(
            children: [
              FeatureIconTile(
                icon: item.icon,
                accent: item.accent,
                size: 40,
                radius: 11,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.title,
                      style: Theme.of(context).textTheme.titleSmall,
                    ),
                    const SizedBox(height: 2),
                    Text(
                      item.subtitle,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                Icons.chevron_right_rounded,
                size: 20,
                color: scheme.onSurfaceVariant,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "Paket" tab: everything about the subscription in one place.
class PackageHubScreen extends StatelessWidget {
  const PackageHubScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const _HubBody(
      title: 'Paket',
      intro: 'Kelola langganan, saldo, dan WiFi Anda.',
      items: [
        _HubItem(
          Icons.event_repeat_rounded,
          FeatureColors.renewal,
          'Perpanjang Langganan',
          'Tambah masa aktif paket',
          RenewalScreen(),
        ),
        _HubItem(
          Icons.trending_up_rounded,
          FeatureColors.upgrade,
          'Upgrade / Ganti Paket',
          'Pindah ke paket internet lain',
          UpgradeScreen(),
        ),
        _HubItem(
          Icons.account_balance_wallet_rounded,
          FeatureColors.topup,
          'Top Up Saldo',
          'Isi saldo transfer atau e-wallet',
          TopupScreen(),
        ),
        _HubItem(
          Icons.router_rounded,
          FeatureColors.wifi,
          'WiFi Saya',
          'Ganti nama dan kata sandi WiFi',
          WifiScreen(),
        ),
        _HubItem(
          Icons.pause_circle_outline_rounded,
          FeatureColors.suspend,
          'Ajukan Suspend',
          'Jeda sementara saat bepergian',
          SuspendScreen(),
        ),
      ],
    );
  }
}

/// "Bantuan" tab: tickets, guide and the speed test.
class HelpHubScreen extends StatelessWidget {
  const HelpHubScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const _HubBody(
      title: 'Bantuan',
      intro: 'Ada kendala? Mulai dari sini.',
      items: [
        _HubItem(
          Icons.support_agent_rounded,
          FeatureColors.ticket,
          'Tiket Bantuan',
          'Laporkan gangguan, lihat balasan',
          TicketsScreen(),
        ),
        _HubItem(
          Icons.network_check_rounded,
          FeatureColors.speedtest,
          'Speed Test',
          'Ukur kecepatan internet saat ini',
          SpeedtestScreen(),
        ),
        _HubItem(
          Icons.menu_book_rounded,
          FeatureColors.ticket,
          'Panduan',
          'Cara memakai tiap fitur aplikasi',
          GuideScreen(),
        ),
      ],
    );
  }
}
