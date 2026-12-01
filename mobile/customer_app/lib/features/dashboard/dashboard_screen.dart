import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';
import '../../core/company/company_logo.dart';
import '../../core/company/company_provider.dart';
import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/feature_colors.dart';
import '../../core/widgets/state_views.dart';
import '../../models/customer.dart';
import '../../models/dashboard_data.dart';
import '../../models/invoice.dart';
import '../auth/auth_provider.dart';
import '../invoices/invoice_detail_screen.dart';
import '../invoices/invoice_provider.dart';
import '../../core/push/push_service.dart';
import '../notifications/notifications_provider.dart';
import '../notifications/notifications_screen.dart';
import '../referral/referral_screen.dart';
import '../renewal/renewal_screen.dart';
import '../speedtest/speedtest_screen.dart';
import '../topup/topup_screen.dart';
import '../upgrade/upgrade_screen.dart';
import '../wifi/wifi_screen.dart';
import '../tickets/tickets_screen.dart';
import 'dashboard_provider.dart';
import 'promo_carousel.dart';
import 'promo_provider.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key, required this.onNavigateToTab});
  final void Function(int tabIndex) onNavigateToTab;

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  Timer? _liveTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<InvoiceProvider>().load();
      context.read<DashboardProvider>().load();
      context.read<NotificationsProvider>().load();
      context.read<CompanyProvider>().load();
      context.read<PromoProvider>().load();
    });

    // Connection status and usage are the one thing on this screen that
    // changes without the customer doing anything, so it refreshes itself
    // instead of waiting for a manual pull. Silent: it must never yank the
    // screen into a loading state while someone is reading it.
    PushService.instance.incoming.addListener(_refreshBell);
    _liveTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted) context.read<DashboardProvider>().load(silent: true);
    });
  }

  /// Keeps the bell's unread count current when a push arrives or the app returns.
  void _refreshBell() {
    if (mounted) context.read<NotificationsProvider>().load(quiet: true);
  }

  @override
  void dispose() {
    PushService.instance.incoming.removeListener(_refreshBell);
    _liveTimer?.cancel();
    super.dispose();
  }

  Future<void> _refresh() async {
    await Future.wait([
      context.read<AuthProvider>().fetchMe(),
      context.read<InvoiceProvider>().load(force: true),
      context.read<DashboardProvider>().load(),
      context.read<NotificationsProvider>().load(),
      context.read<PromoProvider>().load(),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final customer = context.watch<AuthProvider>().customer;
    final invoiceProvider = context.watch<InvoiceProvider>();
    final dashboardProvider = context.watch<DashboardProvider>();
    final unreadCount = context.watch<NotificationsProvider>().unreadCount;
    final company = context.watch<CompanyProvider>().info;
    final banners = context.watch<PromoProvider>().banners;

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        toolbarHeight: 64,
        title: Row(
          children: [
            CompanyLogo(company: company, size: 34, radius: 10),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    company?.name ?? 'Salfanet',
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  if (customer != null)
                    Text(
                      customer.name,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: Badge(
              label: Text('$unreadCount'),
              isLabelVisible: unreadCount > 0,
              child: const Icon(Icons.notifications_none_rounded),
            ),
            tooltip: 'Notifikasi',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => NotificationsScreen(
                  onNavigateToTab: widget.onNavigateToTab,
                ),
              ),
            ),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: customer == null
            ? const ScrollableCenter(
                child: AppLoadingState(label: 'Memuat data akun...'),
              )
            : ResponsiveContainer(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
                  children: [
                    Text(
                      'Halo, ${customer.name.split(' ').first}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'ID: ${customer.username}',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(height: 12),
                    _StatusHeroCard(customer: customer),
                    // Urutan menurut prioritas aksi: tagihan yang belum dibayar
                    // satu-satunya hal di layar ini yang merugikan bila terlewat.
                    if (invoiceProvider.nextUnpaid != null) ...[
                      const SizedBox(height: 14),
                      _UnpaidInvoiceCard(invoice: invoiceProvider.nextUnpaid!),
                    ],
                    const SizedBox(height: 18),
                    _SectionLabel('Menu Cepat'),
                    const SizedBox(height: 10),
                    _QuickMenu(onNavigateToTab: widget.onNavigateToTab),
                    if (banners.isNotEmpty) ...[
                      const SizedBox(height: 18),
                      _SectionLabel('Promo & Info'),
                      const SizedBox(height: 10),
                      PromoCarousel(banners: banners),
                    ],
                    if (dashboardProvider.data != null) ...[
                      const SizedBox(height: 18),
                      _SectionLabel('Status Koneksi'),
                      const SizedBox(height: 10),
                      _ConnectionCard(
                        data: dashboardProvider.data!,
                        pppoeUsername: customer.username,
                        lastUpdated: dashboardProvider.lastUpdated,
                      ),
                    ],
                    const SizedBox(height: 18),
                    _SectionLabel('Detail Akun'),
                    const SizedBox(height: 10),
                    _AccountDetailCard(customer: customer),
                  ],
                ),
              ),
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.text);
  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(text, style: Theme.of(context).textTheme.titleMedium);
  }
}

/// The focal point of the screen: the one figure a customer opens this app to
/// check is how much time is left on their package, so it is the largest thing
/// on the page and everything else defers to it.
class _StatusHeroCard extends StatelessWidget {
  const _StatusHeroCard({required this.customer});
  final CustomerProfile customer;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final brightness = Theme.of(context).brightness;
    final profile = customer.profile;
    final daysLeft = customer.expiredAt?.difference(DateTime.now()).inDays;
    final expiringSoon = daysLeft != null && daysLeft <= 3;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Color.alphaBlend(
          scheme.primary.withValues(alpha: 0.10),
          scheme.surfaceContainerLow,
        ),
        border: Border.all(color: scheme.primary.withValues(alpha: 0.22)),
        borderRadius: BorderRadius.circular(AppRadius.hero),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Paket Aktif',
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      profile?.name ?? 'Tanpa paket',
                      style: Theme.of(
                        context,
                      ).textTheme.titleLarge?.copyWith(color: scheme.onSurface),
                    ),
                  ],
                ),
              ),
              _StatusChip(status: customer.status),
            ],
          ),
          const SizedBox(height: 12),
          if (daysLeft != null && daysLeft > 0)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Sisa Masa Aktif',
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: '$daysLeft',
                        style: Theme.of(context).textTheme.displayMedium
                            ?.copyWith(color: scheme.primary),
                      ),
                      TextSpan(
                        text: '  Hari',
                        style: Theme.of(context).textTheme.titleMedium
                            ?.copyWith(color: scheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
              ],
            )
          else
            Text(
              _daysLabel(daysLeft),
              style: Theme.of(
                context,
              ).textTheme.headlineMedium?.copyWith(color: scheme.onSurface),
            ),
          const SizedBox(height: 2),
          Row(
            children: [
              if (expiringSoon) ...[
                Icon(
                  Icons.error_outline_rounded,
                  size: 15,
                  color: StatusColors.danger(brightness),
                ),
                const SizedBox(width: 5),
              ],
              Expanded(
                child: Text(
                  customer.expiredAt == null
                      ? 'Tanggal berakhir belum diatur'
                      : 'Berlaku sampai ${formatDate(customer.expiredAt!)}',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: expiringSoon
                        ? StatusColors.danger(brightness)
                        : scheme.onSurfaceVariant,
                    fontWeight: expiringSoon ? FontWeight.w600 : null,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (profile?.downloadSpeed case final download?)
                _HeroPill(
                  icon: Icons.download_rounded,
                  text: 'Unduh $download Mbps',
                ),
              if (profile?.uploadSpeed case final upload?)
                _HeroPill(
                  icon: Icons.upload_rounded,
                  text: 'Unggah $upload Mbps',
                ),
              _HeroPill(
                icon: Icons.account_balance_wallet_outlined,
                text: 'Saldo ${formatCurrency(customer.balance ?? 0)}',
              ),
            ],
          ),
          const SizedBox(height: 10),
          LayoutBuilder(
            builder: (context, constraints) {
              const padding = 10.0;
              const iconSize = 16.0;
              const gap = 8.0;
              final textStyle =
                  FilledButtonTheme.of(context).style?.textStyle?.resolve({}) ??
                  Theme.of(context).textTheme.labelLarge;
              final label = TextPainter(
                text: TextSpan(text: 'Perpanjang', style: textStyle),
                textDirection: Directionality.of(context),
                textScaler: MediaQuery.textScalerOf(context),
                maxLines: 1,
              )..layout();
              final buttonWidth =
                  label.width.ceilToDouble() + padding * 2 + iconSize + gap + 4;
              label.dispose();

              final renew = FilledButton.icon(
                style: FilledButton.styleFrom(
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(horizontal: padding),
                ),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const RenewalScreen()),
                ),
                icon: const Icon(Icons.event_repeat_rounded, size: iconSize),
                label: const Text('Perpanjang', softWrap: false),
              );
              final topUp = OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(horizontal: padding),
                  foregroundColor: scheme.primary,
                  side: BorderSide(
                    color: scheme.primary.withValues(alpha: 0.40),
                  ),
                ),
                onPressed: () => Navigator.of(
                  context,
                ).push(MaterialPageRoute(builder: (_) => const TopupScreen())),
                icon: const Icon(Icons.add_card_rounded, size: iconSize),
                label: const Text('Isi Saldo', softWrap: false),
              );

              if (constraints.maxWidth < buttonWidth * 2 + gap) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    renew,
                    const SizedBox(height: gap),
                    topUp,
                  ],
                );
              }
              return Row(
                children: [
                  Expanded(child: renew),
                  const SizedBox(width: gap),
                  Expanded(child: topUp),
                ],
              );
            },
          ),
        ],
      ),
    );
  }

  String _daysLabel(int? daysLeft) {
    if (daysLeft == null) return '-';
    if (daysLeft < 0) return 'Masa aktif habis';
    if (daysLeft == 0) return 'Berakhir hari ini';
    return '$daysLeft hari lagi';
  }
}

class _HeroPill extends StatelessWidget {
  const _HeroPill({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: scheme.onSurfaceVariant.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(AppRadius.control),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: scheme.onSurfaceVariant),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: scheme.onSurfaceVariant,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.status});
  final String status;

  @override
  Widget build(BuildContext context) {
    final brightness = Theme.of(context).brightness;
    final scheme = Theme.of(context).colorScheme;
    final active = status.toUpperCase() == 'ACTIVE';
    final color = active
        ? StatusColors.success(brightness)
        : StatusColors.danger(brightness);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(AppRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            active ? Icons.check_circle_rounded : Icons.pause_circle_rounded,
            size: 13,
            color: color,
          ),
          const SizedBox(width: 5),
          Text(
            active ? 'Aktif' : status,
            style: TextStyle(
              color: color,
              fontWeight: FontWeight.w700,
              fontSize: 11.5,
            ),
          ),
        ],
      ),
    );
  }
}

/// The rest of the account: identity fields and balance that the hero card
/// deliberately leaves out so the days-left figure stays the one thing that
/// competes for attention up there. Everything here is a fact already in
/// CustomerProfile — nothing invented to look more complete than it is.
class _AccountDetailCard extends StatelessWidget {
  const _AccountDetailCard({required this.customer});
  final CustomerProfile customer;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final profile = customer.profile;
    final autoRenewal = customer.autoRenewal ?? false;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: StatBlock(
                    label: 'ID Pelanggan',
                    value: customer.customerId?.isNotEmpty == true
                        ? customer.customerId!
                        : customer.username,
                  ),
                ),
                Expanded(
                  child: StatBlock(label: 'Username', value: customer.username),
                ),
              ],
            ),
            if (profile?.price != null) ...[
              const SizedBox(height: 14),
              StatBlock(
                label: 'Harga Paket',
                value: '${formatCurrency(profile!.price!)} / bulan',
              ),
            ],
            const Divider(height: 26),
            Row(
              children: [
                Icon(
                  autoRenewal
                      ? Icons.check_circle_rounded
                      : Icons.radio_button_unchecked_rounded,
                  size: 16,
                  color: autoRenewal
                      ? StatusColors.success(Theme.of(context).brightness)
                      : scheme.onSurfaceVariant,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    autoRenewal
                        ? 'Perpanjangan otomatis aktif'
                        : 'Perpanjangan otomatis nonaktif',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: scheme.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
            if (customer.address?.isNotEmpty == true) ...[
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.location_on_outlined,
                    size: 16,
                    color: scheme.onSurfaceVariant,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      customer.address!,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _QuickMenuItem {
  const _QuickMenuItem(this.icon, this.label, this.accent, this.onTap);
  final IconData icon;
  final String label;
  final FeatureAccent accent;
  final VoidCallback onTap;
}

/// Each destination keeps its own hue here and everywhere else it appears, so
/// the grid becomes something a customer navigates by color instead of
/// re-reading eight labels every time.
class _QuickMenu extends StatelessWidget {
  const _QuickMenu({required this.onNavigateToTab});
  final void Function(int) onNavigateToTab;

  @override
  Widget build(BuildContext context) {
    final items = [
      _QuickMenuItem(
        Icons.receipt_long_rounded,
        'Tagihan',
        FeatureColors.invoice,
        () => onNavigateToTab(1),
      ),
      _QuickMenuItem(
        Icons.router_rounded,
        'WiFi',
        FeatureColors.wifi,
        () => _push(context, const WifiScreen()),
      ),
      _QuickMenuItem(
        Icons.support_agent_rounded,
        'Tiket',
        FeatureColors.ticket,
        () => _push(context, const TicketsScreen()),
      ),
      _QuickMenuItem(
        Icons.account_balance_wallet_rounded,
        'Top Up',
        FeatureColors.topup,
        () => _push(context, const TopupScreen()),
      ),
      _QuickMenuItem(
        Icons.event_repeat_rounded,
        'Perpanjang',
        FeatureColors.renewal,
        () => _push(context, const RenewalScreen()),
      ),
      _QuickMenuItem(
        Icons.trending_up_rounded,
        'Upgrade',
        FeatureColors.upgrade,
        () => _push(context, const UpgradeScreen()),
      ),
      _QuickMenuItem(
        Icons.volunteer_activism_rounded,
        'Ajak Teman',
        FeatureColors.referral,
        () => _push(context, const ReferralScreen()),
      ),
      _QuickMenuItem(
        Icons.network_check_rounded,
        'Speed Test',
        FeatureColors.speedtest,
        () => _push(context, const SpeedtestScreen()),
      ),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final itemWidth = (constraints.maxWidth - 12) / 4;
        return Wrap(
          spacing: 4,
          runSpacing: 4,
          children: [
            for (final item in items)
              SizedBox(
                width: itemWidth,
                child: _QuickMenuTile(item: item),
              ),
          ],
        );
      },
    );
  }

  void _push(BuildContext context, Widget screen) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }
}

class _QuickMenuTile extends StatelessWidget {
  const _QuickMenuTile({required this.item});
  final _QuickMenuItem item;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.card),
      onTap: item.onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 2),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            FeatureIconTile(icon: item.icon, accent: item.accent),
            const SizedBox(height: 5),
            Text(
              item.label,
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelSmall,
            ),
          ],
        ),
      ),
    );
  }
}

/// The one card allowed to break the calm: an unpaid bill is the only thing on
/// this screen that costs the customer something if they scroll past it, so it
/// carries the amount at title size and its own action button.
class _UnpaidInvoiceCard extends StatelessWidget {
  const _UnpaidInvoiceCard({required this.invoice});
  final Invoice invoice;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final brightness = Theme.of(context).brightness;
    final overdue = invoice.isOverdue;
    final accentColor = overdue
        ? StatusColors.danger(brightness)
        : StatusColors.warning(brightness);

    // A plain card like the rest of the page: the status reads from the
    // colored icon and label, and the brand button stays the only filled
    // color, instead of a tinted panel competing with it.
    return Container(
      decoration: BoxDecoration(
        color: scheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(AppRadius.card),
        border: Border.all(color: scheme.outlineVariant),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                overdue ? Icons.warning_amber_rounded : Icons.schedule_rounded,
                size: 18,
                color: accentColor,
              ),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  overdue ? 'Tagihan terlambat' : 'Tagihan belum dibayar',
                  style: Theme.of(
                    context,
                  ).textTheme.titleSmall?.copyWith(color: accentColor),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            formatCurrency(invoice.amount),
            style: Theme.of(
              context,
            ).textTheme.headlineSmall?.copyWith(color: scheme.onSurface),
          ),
          const SizedBox(height: 3),
          Text(
            'Jatuh tempo ${formatDate(invoice.dueDate)} · ${invoice.invoiceNumber}',
            style: Theme.of(
              context,
            ).textTheme.bodySmall?.copyWith(color: scheme.onSurfaceVariant),
          ),
          const SizedBox(height: 14),
          FilledButton(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => InvoiceDetailScreen(invoice: invoice),
              ),
            ),
            child: const Text('Lihat & Bayar'),
          ),
        ],
      ),
    );
  }
}

/// PPPoE status, not a generic "online/offline" card: the account name that
/// is actually authenticating, how long that session has held, and the IP it
/// was handed — the specifics a customer's ISP support line would ask for
/// anyway. Usage has no progress bar: these packages carry no quota, and a
/// bar would invent a limit the customer does not have.
class _ConnectionCard extends StatelessWidget {
  const _ConnectionCard({
    required this.data,
    required this.pppoeUsername,
    required this.lastUpdated,
  });
  final DashboardData data;
  final String pppoeUsername;
  final DateTime? lastUpdated;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final brightness = Theme.of(context).brightness;
    final onlineColor = data.isOnline
        ? StatusColors.success(brightness)
        : StatusColors.danger(brightness);
    final sessionDuration = data.sessionStartTime != null
        ? DateTime.now().difference(data.sessionStartTime!)
        : null;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 9,
                  height: 9,
                  decoration: BoxDecoration(
                    color: onlineColor,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 9),
                Expanded(
                  child: Text(
                    data.isOnline ? 'PPPoE terhubung' : 'PPPoE terputus',
                    style: Theme.of(
                      context,
                    ).textTheme.titleSmall?.copyWith(color: onlineColor),
                  ),
                ),
                if (lastUpdated != null)
                  Text(
                    'Diperbarui ${formatRelativeTime(lastUpdated!)}',
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: scheme.onSurfaceVariant,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: StatBlock(label: 'Akun PPPoE', value: pppoeUsername),
                ),
                Expanded(
                  child: StatBlock(
                    label: 'Alamat IP',
                    // Online with no address means the router answered but the
                    // session carried none — saying so beats a bare dash that
                    // reads like the app failed to load.
                    value:
                        data.ipAddress ??
                        (data.isOnline ? 'Belum terbaca' : 'Tidak aktif'),
                  ),
                ),
              ],
            ),
            if (data.isOnline) ...[
              const SizedBox(height: 14),
              StatBlock(
                label: 'Terhubung selama',
                value: sessionDuration != null
                    ? formatDuration(sessionDuration)
                    : 'Belum terbaca',
              ),
            ],
            const Divider(height: 26),
            Text(
              'Pemakaian bulan ini',
              style: Theme.of(
                context,
              ).textTheme.labelSmall?.copyWith(color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: StatBlock(
                    label: 'Unduh',
                    value: formatBytes(data.downloadBytes),
                    icon: Icons.south_rounded,
                    valueColor: FeatureColors.invoice.of(brightness),
                  ),
                ),
                Expanded(
                  child: StatBlock(
                    label: 'Unggah',
                    value: formatBytes(data.uploadBytes),
                    icon: Icons.north_rounded,
                    valueColor: FeatureColors.renewal.of(brightness),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
