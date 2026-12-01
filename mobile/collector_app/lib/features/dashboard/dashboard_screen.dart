import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
import '../../core/formatters.dart';
import '../../core/push/push_service.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/state_views.dart';
import '../notifications/notifications_provider.dart';
import '../notifications/notifications_screen.dart';

/// Answers the collector's first question: "berapa yang belum tertagih
/// bulan ini" — same summary the web portal's dashboard card shows.
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _summary;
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
        title: const Text('Beranda'),
        actions: [
          Builder(builder: (context) {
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
          }),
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
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(Gap.page),
            children: [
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
                      child: Text(_monthLabel, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis),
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
              _CollectHero(
                collected: _n('total_amount'),
                outstanding: _n('unpaid_amount'),
                count: _n('invoice_count').toInt(),
                unpaidCount: _n('unpaid_count').toInt(),
              ),
              const SizedBox(height: Gap.md),
              Row(
                children: [
                  Expanded(child: _StatTile(label: 'Belum Tertagih', value: formatCurrency(_n('unpaid_amount')), sub: '${_n('unpaid_count')} tagihan terbuka', tone: _n('unpaid_count') > 0 ? Tone.danger : Tone.success)),
                  const SizedBox(width: Gap.md),
                  Expanded(child: _StatTile(label: 'Hari Ini', value: formatCurrency(_n('today_amount')), sub: '${_n('today_count')} transaksi')),
                ],
              ),
              const SizedBox(height: Gap.md),
              Row(
                children: [
                  Expanded(child: _StatTile(label: 'Tunai', value: formatCurrency(_n('cash_amount')), icon: Icons.payments_outlined)),
                  const SizedBox(width: Gap.md),
                  Expanded(child: _StatTile(label: 'Transfer', value: formatCurrency(_n('transfer_amount')), icon: Icons.account_balance_outlined)),
                ],
              ),
              const SizedBox(height: Gap.md),
              Row(
                children: [
                  Expanded(child: _StatTile(label: 'Tagihan Terbit', value: '${_n('bill_count')}', sub: formatCurrency(_n('bill_amount')))),
                  const SizedBox(width: Gap.md),
                  Expanded(child: _StatTile(label: 'Sudah Dibayar', value: '${_n('bill_paid_count')}', sub: formatCurrency(_n('bill_paid_amount')))),
                ],
              ),
              const SizedBox(height: Gap.md),
              _StatTile(
                label: 'Pelanggan Terisolir',
                value: '${_n('isolir_count')}',
                icon: Icons.wifi_off_rounded,
                tone: _n('isolir_count') > 0 ? Tone.warning : Tone.neutral,
              ),
            ],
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
    final fg = onColor(base);
    final total = collected + outstanding;
    final ratio = total <= 0 ? 0.0 : (collected / total).clamp(0.0, 1.0).toDouble();
    return Container(
      padding: const EdgeInsets.all(Gap.lg),
      decoration: BoxDecoration(
        gradient: LinearGradient(colors: [base, Color.lerp(base, AppTheme.brandDeep, 0.35)!], begin: Alignment.topLeft, end: Alignment.bottomRight),
        borderRadius: BorderRadius.circular(AppTheme.radiusBrand),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Tertagih bulan ini', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: fg.withValues(alpha: 0.85))),
          const SizedBox(height: Gap.xs),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(formatCurrency(collected), style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, height: 1.15, color: fg)),
          ),
          const SizedBox(height: Gap.md),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: ratio,
              minHeight: 8,
              backgroundColor: fg.withValues(alpha: 0.22),
              valueColor: AlwaysStoppedAnimation(fg),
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
                Expanded(child: Text(label, style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant), maxLines: 1, overflow: TextOverflow.ellipsis)),
              ],
            ),
            const SizedBox(height: Gap.sm),
            Text(value, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800), maxLines: 1, overflow: TextOverflow.ellipsis),
            if (sub != null) ...[
              const SizedBox(height: 2),
              Text(sub!, style: TextStyle(fontSize: 11.5, color: context.colors.onSurfaceVariant), maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ],
        ),
      ),
    );
  }
}
