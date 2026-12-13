import 'package:flutter/material.dart';
import '../more/more_screen.dart' show confirmLogout;
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart' show ResponsiveContainer, HeroCard, ColoredStatCard, QuickActionTile, StatTone, FadeSlideIn, SalfanetThemeContext, PremiumBackdrop;

import '../../core/api/api_client.dart';
import '../../core/branding/company_brand.dart';
import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/entity_tile.dart';
import '../../core/widgets/state_views.dart';
import '../../core/widgets/underline_tabs.dart';
import '../deposit/deposit_screen.dart';
import '../notifications/notifications_screen.dart';
import 'promo_carousel.dart';

/// Ringkasan agen: saldo, penjualan dan komisi per periode, stok voucher,
/// akses cepat, dan deposit terakhir — sama dengan dashboard portal web agen.
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key, this.onOpenTab});

  /// Pindah tab di shell: 1 Voucher, 2 Transaksi, 3 Saldo.
  final void Function(int index, {bool generate})? onOpenTab;

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  Map<String, dynamic>? _data;
  bool _loading = true;
  String? _error;
  String _period = 'today';
  int _unread = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = _data == null;
      _error = null;
    });
    try {
      final res = await ApiClient.instance.get('/api/agent/dashboard', query: {'limit': 1});
      if (!mounted) return;
      setState(() => _data = res is Map ? Map<String, dynamic>.from(res) : null);
      try {
        final n = await ApiClient.instance.get('/api/agent/notifications');
        if (mounted && n is Map) setState(() => _unread = numOf(Map<String, dynamic>.from(n), 'unreadCount').toInt());
      } on ApiException catch (_) {}
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _topUp() async {
    final gateways = (_data?['paymentGateways'] as List?)?.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() ?? const [];
    final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => DepositScreen(gateways: gateways)));
    if (ok == true) _load();
  }

  Widget _hero(BuildContext context, Map<String, dynamic>? agent, Map<String, dynamic>? stats) {
    final balance = numOf(agent, 'balance');
    final minBalance = numOf(agent, 'minBalance');
    final low = minBalance > 0 && balance < minBalance;
    final brand = context.salfanetBrand;
    final fg = brand.heroForeground;
    Widget stat(String label, num v) => Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('${v.toInt()}', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: fg, height: 1.1)),
          const SizedBox(height: 2),
          Text(label, style: TextStyle(fontSize: 12, color: fg.withValues(alpha: 0.88))),
        ],
      ),
    );
    return FadeSlideIn(
      child: HeroCard(
        title: 'Saldo Agen',
        value: formatCurrency(balance),
        caption: low ? 'Saldo di bawah minimum ${formatCurrency(minBalance)}' : null,
        leading: low ? Icon(Icons.warning_amber_rounded, color: fg, size: 20) : null,
        trailing: FilledButton(
          onPressed: _topUp,
          style: FilledButton.styleFrom(
            backgroundColor: fg,
            foregroundColor: brand.heroStart,
            minimumSize: const Size(0, 48),
            padding: const EdgeInsets.symmetric(horizontal: 14),
            textStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
          ),
          child: const Text('Top Up', softWrap: false),
        ),
        footer: Row(children: [stat('Stok', numOf(stats, 'waiting')), stat('Dibuat', numOf(stats, 'generated')), stat('Terpakai', numOf(stats, 'used'))]),
      ),
    );
  }

  Widget _row(BuildContext context, String label, String value, {bool big = false, Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: [
          Expanded(
            child: Text(label, style: TextStyle(fontSize: 14, color: context.colors.onSurfaceVariant)),
          ),
          Text(
            value,
            style: TextStyle(fontSize: big ? 22 : 16, fontWeight: FontWeight.w800, color: color),
          ),
        ],
      ),
    );
  }

  Widget _periodCard(BuildContext context, Map<String, dynamic>? stats) {
    final key = _period == 'today'
        ? 'today'
        : _period == 'month'
        ? 'currentMonth'
        : 'allTime';
    final m = mapOf(stats, key);
    final line = Divider(height: 1, color: context.colors.outlineVariant);
    Widget tile(IconData icon, StatTone tone, String label, String value) =>
        Expanded(child: ColoredStatCard(icon: icon, tone: tone, label: label, value: value));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SectionHeader('Statistik Penjualan'),
        UnderlineTabs(
          padding: EdgeInsets.zero,
          options: const [('today', 'Hari ini'), ('month', 'Bulan ini'), ('all', 'Semua')],
          selected: _period,
          onSelected: (v) => setState(() => _period = v),
        ),
        const SizedBox(height: Gap.sm),
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              tile(Icons.confirmation_number_outlined, StatTone.info, 'Voucher terjual', '${numOf(m, 'count').toInt()}'),
              const SizedBox(width: Gap.sm),
              tile(Icons.payments_outlined, StatTone.success, 'Penjualan', formatCurrency(numOf(m, 'income'))),
            ],
          ),
        ),
        _row(context, 'Komisi', formatCurrency(numOf(m, 'total')), color: context.tone(Tone.success)),
        line,
      ],
    );
  }

  Widget _quick(BuildContext context, IconData icon, Tone tone, String label, VoidCallback? onTap) {
    final t = switch (tone) {
      Tone.success => StatTone.success,
      Tone.warning => StatTone.warning,
      Tone.danger => StatTone.danger,
      Tone.neutral => StatTone.neutral,
      _ => StatTone.info,
    };
    return Expanded(child: QuickActionTile(icon: icon, label: label, tone: t, onTap: onTap ?? () {}));
  }

  @override
  Widget build(BuildContext context) {
    final agent = mapOf(_data, 'agent');
    final stats = mapOf(_data, 'stats');
    final deposits = (_data?['deposits'] as List?)?.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() ?? const [];
    final vouchers = (_data?['vouchers'] as List?)?.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() ?? const [];
    final open = widget.onOpenTab;

    return Scaffold(
      appBar: AppBar(
        leadingWidth: 56,
        leading: const Padding(
          padding: EdgeInsets.only(left: Gap.page),
          child: Center(child: CompanyMark(icon: Icons.storefront_rounded, size: 32)),
        ),
        title: const Text('Salfanet Agen'),
        actions: [
          IconButton(tooltip: 'Keluar', icon: const Icon(Icons.logout_rounded), onPressed: () => confirmLogout(context)),
          IconButton(
            tooltip: 'Notifikasi',
            icon: Badge(
              isLabelVisible: _unread > 0,
              label: Text(_unread > 99 ? '99+' : '$_unread'),
              child: const Icon(Icons.notifications_outlined),
            ),
            onPressed: () async {
              await Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NotificationsScreen()));
              _load();
            },
          ),
        ],
      ),
      body: DataStateView(
        loading: _loading,
        error: _error,
        isEmpty: false,
        emptyIcon: Icons.dashboard_outlined,
        emptyMessage: '',
        onRetry: _load,
        child: PremiumBackdrop(child: RefreshIndicator(
          onRefresh: _load,
          child: ResponsiveContainer(
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: EdgeInsets.fromLTRB(Gap.page, Gap.sm, Gap.page, listBottomPadding(context)),
              children: [
                Text(
                  'Halo, ${str(agent, 'name') ?? 'Agen'}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, height: 1.25),
                ),
                const SizedBox(height: Gap.sm),
                const PromoCarousel(),
                const SizedBox(height: Gap.xs),
                _hero(context, agent, stats),
                const SizedBox(height: Gap.md),
                const SectionHeader('Aksi Cepat'),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Gap.xs, vertical: Gap.xs),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _quick(context, Icons.add_circle_outline_rounded, Tone.primary, 'Buat Voucher', () => open?.call(1, generate: true)),
                        _quick(context, Icons.receipt_long_rounded, Tone.violet, 'Riwayat Penjualan', () => open?.call(2)),
                        _quick(context, Icons.account_balance_wallet_outlined, Tone.success, 'Deposit', _topUp),
                        _quick(context, Icons.print_outlined, Tone.warning, 'Cetak Voucher', () => open?.call(1)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: Gap.lg),
                _periodCard(context, stats),
                if (vouchers.isNotEmpty) ...[
                  const SizedBox(height: Gap.md),
                  SectionHeader('Voucher Terbaru', action: 'Lihat Semua', onAction: () => open?.call(1)),
                  for (final voucher in vouchers)
                    EntityTile(
                      icon: Icons.confirmation_number_outlined,
                      tone: Tone.primary,
                      title: str(voucher, 'code') ?? 'Voucher',
                      subtitle: str(voucher, 'profileName'),
                      trailing: StatusPill.status(str(voucher, 'status') ?? '-'),
                      onTap: () => open?.call(1),
                    ),
                ],
                const SizedBox(height: Gap.lg),
                const SectionHeader('Deposit terakhir'),
                if (deposits.isEmpty)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(Gap.lg),
                      child: Center(
                        child: Text('Belum ada deposit.', style: TextStyle(color: context.colors.onSurfaceVariant)),
                      ),
                    ),
                  )
                else
                  for (final d in deposits) ...[
                    EntityTile(
                      icon: Icons.account_balance_wallet_outlined,
                      tone: Tone.primary,
                      title: formatCurrency(numOf(d, 'amount')),
                      subtitle: formatDateTimeOrNull(dateOf(d, 'createdAt')),
                      trailing: StatusPill.status(str(d, 'status') ?? '-'),
                    ),
                    const SizedBox(height: Gap.sm),
                  ],
                const SizedBox(height: Gap.sm),
                Text(
                  'Saldo bertambah otomatis setelah pembayaran lunas atau disetujui admin.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: context.colors.outline),
                ),
              ],
            ),
          ),
        )),
      ),
    );
  }
}
