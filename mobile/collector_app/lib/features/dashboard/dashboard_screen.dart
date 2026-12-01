import 'package:flutter/material.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart' show ResponsiveContainer;
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
import '../../core/formatters.dart';
import '../../core/push/push_service.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/entity_tile.dart';
import '../../core/widgets/state_views.dart';
import '../../core/widgets/trend_card.dart';
import '../auth/auth_provider.dart';
import '../notifications/notifications_provider.dart';
import '../notifications/notifications_screen.dart';

/// Answers the collector's first question: "berapa yang belum tertagih
/// bulan ini" — same summary the web portal's dashboard card shows.
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key, this.onOpenTab});

  /// Pindah tab di shell: 1 Tagihan, 2 Pelanggan, 3 Setoran.
  final void Function(int index)? onOpenTab;

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _summary;

  /// Total tertagih per bulan (yyyy-MM), dari riwayat kolektor; kosong bila gagal dimuat.
  Map<String, double> _trend = const {};
  late String _period = _thisMonth();

  static String _thisMonth() {
    final d = DateTime.now();
    return '${d.year}-${d.month.toString().padLeft(2, '0')}';
  }

  String _shiftMonth(int delta) {
    final p = _period.split('-').map(int.parse).toList();
    final d = DateTime(p[0], p[1] + delta, 1);
    return '${d.year}-${d.month.toString().padLeft(2, '0')}';
  }

  String get _monthLabel {
    final p = _period.split('-').map(int.parse).toList();
    return DateFormat('MMMM yyyy', 'id_ID').format(DateTime(p[0], p[1], 1));
  }

  @override
  void initState() {
    super.initState();
    _load();
    PushService.instance.incoming.addListener(_refreshBell);
    WidgetsBinding.instance.addPostFrameCallback((_) => _refreshBell());
  }

  @override
  void dispose() {
    PushService.instance.incoming.removeListener(_refreshBell);
    super.dispose();
  }

  /// Keeps the bell's unread count current: on open, when a push arrives, and when the app returns.
  void _refreshBell() {
    if (mounted) context.read<NotificationsProvider>().load(quiet: true);
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ApiClient.instance.get('/api/collector/dashboard', query: {'period': _period});
      setState(() => _summary = res is Map ? Map<String, dynamic>.from(res['summary'] as Map? ?? res) : null);
      try {
        final h = await ApiClient.instance.get('/api/collector/history', query: {'months': 6});
        if (mounted && h is Map) {
          final byMonth = <String, double>{};
          for (final m in (h['monthly'] as List?) ?? const []) {
            if (m is Map) byMonth['${m['month']}'] = m['total_amount'] is num ? (m['total_amount'] as num).toDouble() : 0.0;
          }
          setState(() => _trend = byMonth);
        }
      } on ApiException catch (_) {}
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  num _n(String key) {
    final v = _summary?[key];
    return v is num ? v : num.tryParse('$v') ?? 0;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Salfanet Kolektor'),
        actions: [
          Builder(
            builder: (context) {
              final unread = context.watch<NotificationsProvider>().unreadCount;
              return IconButton(
                tooltip: 'Notifikasi',
                onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NotificationsScreen())),
                icon: Badge(
                  isLabelVisible: unread > 0,
                  label: Text(unread > 99 ? '99+' : '$unread'),
                  child: const Icon(Icons.notifications_outlined),
                ),
              );
            },
          ),
        ],
      ),
      body: DataStateView(
        loading: _loading && _summary == null,
        error: _error,
        isEmpty: false,
        emptyIcon: Icons.dashboard_outlined,
        emptyMessage: '',
        onRetry: _load,
        child: RefreshIndicator(
          onRefresh: _load,
          child: ResponsiveContainer(
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.all(Gap.page),
              children: [
                Text(
                  'Halo, ${context.watch<AuthProvider>().user?.name.split(' ').first ?? 'Kolektor'}',
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, height: 1.25),
                ),
                const SizedBox(height: 2),
                Text('Kelola penagihan pelanggan di wilayah Anda.', style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                const SizedBox(height: Gap.sm),
                // Period switcher — same prev/month/next strip as the web.
                Row(
                  children: [
                    IconButton(
                      tooltip: 'Bulan sebelumnya',
                      onPressed: () {
                        _period = _shiftMonth(-1);
                        _load();
                      },
                      icon: const Icon(Icons.chevron_left_rounded),
                    ),
                    Expanded(
                      child: Center(
                        child: Text(
                          _monthLabel,
                          style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Bulan berikutnya',
                      onPressed: () {
                        _period = _shiftMonth(1);
                        _load();
                      },
                      icon: const Icon(Icons.chevron_right_rounded),
                    ),
                  ],
                ),
                const SizedBox(height: Gap.sm),
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        child: _StatTile(label: 'Target', value: '${_n('bill_count')}', sub: 'Tagihan', icon: Icons.flag_outlined),
                      ),
                      const SizedBox(width: Gap.sm),
                      Expanded(
                        child: _StatTile(
                          label: 'Terbayar',
                          value: '${_n('bill_paid_count')}',
                          sub: formatCurrency(_n('bill_paid_amount')),
                          icon: Icons.check_circle_outline_rounded,
                          tone: Tone.success,
                        ),
                      ),
                      const SizedBox(width: Gap.sm),
                      Expanded(
                        child: _StatTile(
                          label: 'Belum',
                          value: '${_n('unpaid_count')}',
                          sub: formatCurrency(_n('unpaid_amount')),
                          icon: Icons.hourglass_bottom_rounded,
                          tone: _n('unpaid_count') > 0 ? Tone.danger : Tone.success,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: Gap.md),
                _ProgressCard(paid: _n('bill_paid_count').toInt(), total: _n('bill_count').toInt()),
                const SizedBox(height: Gap.md),
                const SectionHeader('Aksi Penagihan'),
                Card(
                  clipBehavior: Clip.antiAlias,
                  child: Column(
                    children: [
                      _ShortcutRow(
                        icon: Icons.people_alt_rounded,
                        tone: Tone.violet,
                        title: 'Pelanggan',
                        subtitle: 'Data pelanggan wilayah',
                        onTap: () => widget.onOpenTab?.call(2),
                      ),
                      const Divider(height: 1, indent: 68),
                      _ShortcutRow(
                        icon: Icons.receipt_long_rounded,
                        tone: Tone.primary,
                        title: 'Pembayaran',
                        subtitle: 'Buka tagihan dan catat pembayaran',
                        onTap: () => widget.onOpenTab?.call(1),
                      ),
                      const Divider(height: 1, indent: 68),
                      _ShortcutRow(
                        icon: Icons.account_balance_wallet_rounded,
                        tone: Tone.success,
                        title: 'Setoran',
                        subtitle: 'Setor hasil penagihan',
                        onTap: () => widget.onOpenTab?.call(3),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: Gap.md),
                _CollectHero(
                  collected: _n('total_amount'),
                  outstanding: _n('unpaid_amount'),
                  count: _n('invoice_count').toInt(),
                  unpaidCount: _n('unpaid_count').toInt(),
                ),
                const SizedBox(height: Gap.md),
                Row(
                  children: [
                    Expanded(
                      child: _StatTile(label: 'Hari Ini', value: formatCurrency(_n('today_amount')), sub: '${_n('today_count')} transaksi'),
                    ),
                    const SizedBox(width: Gap.md),
                    Expanded(
                      child: _StatTile(
                        label: 'Pelanggan Terisolir',
                        value: '${_n('isolir_count')}',
                        icon: Icons.wifi_off_rounded,
                        tone: _n('isolir_count') > 0 ? Tone.warning : Tone.neutral,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: Gap.md),
                Row(
                  children: [
                    Expanded(
                      child: _StatTile(label: 'Tunai', value: formatCurrency(_n('cash_amount')), icon: Icons.payments_outlined),
                    ),
                    const SizedBox(width: Gap.md),
                    Expanded(
                      child: _StatTile(label: 'Transfer', value: formatCurrency(_n('transfer_amount')), icon: Icons.account_balance_outlined),
                    ),
                  ],
                ),
                const SizedBox(height: Gap.lg),
                const SizedBox(height: Gap.lg),
                if (_trend.values.any((v) => v > 0)) ...[
                  Builder(
                    builder: (context) {
                      final now = DateTime.now();
                      final keys = [
                        for (var i = 5; i >= 0; i--)
                          () {
                            final d = DateTime(now.year, now.month - i, 1);
                            return '${d.year}-${d.month.toString().padLeft(2, '0')}';
                          }(),
                      ];
                      return TrendCard(
                        title: 'Tren Penagihan',
                        subtitle: 'Total tertagih 6 bulan terakhir',
                        labels: [for (final k in keys) monthShort(k)],
                        values: [for (final k in keys) _trend[k] ?? 0.0],
                      );
                    },
                  ),
                  const SizedBox(height: Gap.md),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Month headline: what has been collected, with a progress bar against what
/// is still open. Text colour follows the brand colour's luminance.
class _CollectHero extends StatelessWidget {
  const _CollectHero({required this.collected, required this.outstanding, required this.count, required this.unpaidCount});

  final num collected;
  final num outstanding;
  final int count;
  final int unpaidCount;

  @override
  Widget build(BuildContext context) {
    final base = context.colors.primary;
    final fg = context.colors.onSurfaceVariant;
    final total = collected + outstanding;
    final ratio = total <= 0 ? 0.0 : (collected / total).clamp(0.0, 1.0).toDouble();
    return Container(
      padding: const EdgeInsets.all(Gap.md),
      decoration: BoxDecoration(
        color: Color.alphaBlend(base.withValues(alpha: 0.10), context.colors.surface),
        border: Border.all(color: base.withValues(alpha: 0.24)),
        borderRadius: BorderRadius.circular(AppTheme.radiusBrand),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Tertagih bulan ini',
            style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: fg.withValues(alpha: 0.85)),
          ),
          const SizedBox(height: Gap.xs),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              formatCurrency(collected),
              style: TextStyle(fontSize: 23, fontWeight: FontWeight.w700, height: 1.15, color: base),
            ),
          ),
          const SizedBox(height: Gap.md),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: ratio,
              minHeight: 5,
              backgroundColor: fg.withValues(alpha: 0.22),
              valueColor: AlwaysStoppedAnimation(base),
            ),
          ),
          const SizedBox(height: Gap.sm),
          Text(
            '$count transaksi · ${(ratio * 100).round()}% dari total tagihan · $unpaidCount masih terbuka',
            style: TextStyle(fontSize: 12, color: fg.withValues(alpha: 0.85)),
          ),
        ],
      ),
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({required this.label, required this.value, this.sub, this.icon, this.tone});

  final String label;
  final String value;
  final String? sub;
  final IconData? icon;
  final Tone? tone;

  @override
  Widget build(BuildContext context) {
    final c = tone != null ? context.tone(tone!) : context.colors.primary;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Gap.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                if (icon != null) ...[Icon(icon, size: 16, color: c), const SizedBox(width: Gap.xs)],
                Expanded(
                  child: Text(label, style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                ),
              ],
            ),
            const SizedBox(height: Gap.sm),
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(value, maxLines: 1, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            ),
            if (sub != null) ...[
              const SizedBox(height: 2),
              Text(sub!, style: TextStyle(fontSize: 11.5, color: context.colors.onSurfaceVariant)),
            ],
          ],
        ),
      ),
    );
  }
}

/// Progres penagihan: persentase tagihan terbit yang sudah dibayar.
class _ProgressCard extends StatelessWidget {
  const _ProgressCard({required this.paid, required this.total});
  final int paid;
  final int total;

  @override
  Widget build(BuildContext context) {
    final ratio = total <= 0 ? 0.0 : (paid / total).clamp(0.0, 1.0).toDouble();
    final c = context.tone(Tone.success);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Gap.md),
        child: Row(
          children: [
            SizedBox(
              width: 60,
              height: 60,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  SizedBox(
                    width: 60,
                    height: 60,
                    child: CircularProgressIndicator(value: ratio, strokeWidth: 5, color: c, backgroundColor: c.withValues(alpha: 0.15)),
                  ),
                  Text('${(ratio * 100).round()}%', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                ],
              ),
            ),
            const SizedBox(width: Gap.lg),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Progres Penagihan', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 2),
                  Text('$paid dari $total tagihan sudah dibayar', style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ShortcutRow extends StatelessWidget {
  const _ShortcutRow({required this.icon, required this.tone, required this.title, required this.subtitle, required this.onTap});
  final IconData icon;
  final Tone tone;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(Gap.md, Gap.sm, Gap.md, Gap.sm),
        child: Row(
          children: [
            RoleIconTile(icon: icon, color: context.tone(tone), size: 40),
            const SizedBox(width: Gap.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  Text(subtitle, style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                ],
              ),
            ),
            Icon(Icons.chevron_right_rounded, color: context.colors.outline),
          ],
        ),
      ),
    );
  }
}
