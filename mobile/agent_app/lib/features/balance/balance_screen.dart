import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/entity_tile.dart';
import '../../core/widgets/state_views.dart';
import '../deposit/deposit_screen.dart';

/// "Saldo" tab: current balance, top-up button and deposit history. Reads the
/// same /api/agent/dashboard payload as Beranda and opens the same DepositScreen.
class BalanceScreen extends StatefulWidget {
  const BalanceScreen({super.key});

  @override
  State<BalanceScreen> createState() => _BalanceScreenState();
}

class _BalanceScreenState extends State<BalanceScreen> {
  Map<String, dynamic>? _data;
  bool _loading = true;
  String? _error;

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
      final res = await ApiClient.instance.get('/api/agent/dashboard', query: {'limit': 20});
      if (mounted) setState(() => _data = res is Map ? Map<String, dynamic>.from(res) : null);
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

  @override
  Widget build(BuildContext context) {
    final agent = mapOf(_data, 'agent');
    final balance = numOf(agent, 'balance');
    final minBalance = numOf(agent, 'minBalance');
    final low = minBalance > 0 && balance < minBalance;
    final deposits = (_data?['deposits'] as List?)?.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() ?? const [];
    final soft = Colors.white.withValues(alpha: 0.75);

    return Scaffold(
      appBar: AppBar(title: const Text('Saldo')),
      body: DataStateView(
        loading: _loading,
        error: _error,
        isEmpty: false,
        emptyIcon: Icons.account_balance_wallet_outlined,
        emptyMessage: '',
        onRetry: _load,
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.fromLTRB(Gap.page, Gap.sm, Gap.page, listBottomPadding(context)),
            children: [
              Container(
                padding: const EdgeInsets.all(Gap.lg),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [AppTheme.brandDeep, AppTheme.brand], begin: Alignment.topLeft, end: Alignment.bottomRight),
                  borderRadius: BorderRadius.circular(AppTheme.radiusBrand),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Saldo saat ini', style: TextStyle(fontSize: 12.5, color: soft)),
                    const SizedBox(height: Gap.xs),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(formatCurrency(balance), style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, color: AppTheme.signal, height: 1.15)),
                    ),
                    if (minBalance > 0) ...[
                      const SizedBox(height: Gap.sm),
                      Text(
                        low ? 'Di bawah saldo minimum ${formatCurrency(minBalance)}' : 'Saldo minimum ${formatCurrency(minBalance)}',
                        style: TextStyle(fontSize: 12.5, fontWeight: low ? FontWeight.w700 : FontWeight.w500, color: low ? const Color(0xFFFFB4A8) : soft),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: Gap.md),
              FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
                onPressed: _topUp,
                icon: const Icon(Icons.add_card_rounded),
                label: const Text('Isi saldo'),
              ),
              const SizedBox(height: Gap.lg),
              const SectionHeader('Riwayat deposit'),
              if (deposits.isEmpty)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(Gap.lg),
                    child: Center(child: Text('Belum ada deposit.', style: TextStyle(color: context.colors.onSurfaceVariant))),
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
            ],
          ),
        ),
      ),
    );
  }
}
