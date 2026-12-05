import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

import '../../core/widgets/azure.dart';
import '../../core/api/api_client.dart';
import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/state_views.dart';

const _statusLabel = {
  'REQUESTED': 'Diajukan',
  'APPROVED': 'Disetujui',
  'REJECTED': 'Ditolak',
  'DISBURSED': 'Berjalan',
  'SETTLED': 'Lunas',
  'CANCELLED': 'Dibatalkan',
};

/// Own kasbon: history, repayment progress, and a request form.
class AdvanceScreen extends StatefulWidget {
  const AdvanceScreen({super.key});

  @override
  State<AdvanceScreen> createState() => _AdvanceScreenState();
}

class _AdvanceScreenState extends State<AdvanceScreen> {
  List<Map<String, dynamic>> _rows = const [];
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/cash-advance/me');
      final list = (res is Map ? res['advances'] : null) as List? ?? const [];
      if (!mounted) return;
      setState(() {
        _rows = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _error = null;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _request() async {
    final done = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => const _RequestSheet(),
    );
    if (done == true) {
      if (mounted) showToast(context, 'Kasbon diajukan, menunggu persetujuan admin');
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final open = _rows.any((r) => const ['REQUESTED', 'APPROVED', 'DISBURSED'].contains(r['status']));
    return Stack(
      children: [
        DataStateView(
          loading: _loading,
          error: _error,
          isEmpty: _rows.isEmpty,
          emptyIcon: Icons.payments_outlined,
          emptyMessage: 'Belum ada kasbon.',
          emptyHint: 'Ajukan kasbon dengan tombol di bawah.',
          onRetry: _load,
          child: RefreshIndicator(
            onRefresh: _load,
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(Gap.page, Gap.page, Gap.page, 96),
              itemCount: _rows.length + 1,
              separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
              itemBuilder: (context, i) {
                if (i == 0) {
                  return Padding(
                    padding: const EdgeInsets.only(bottom: Gap.md),
                    child: Text('Kasbon', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
                  );
                }
                final r = _rows[i - 1];
                final amount = (r['amount'] as num?) ?? 0;
                final repaid = (r['repaidAmount'] as num?) ?? 0;
                final status = '${r['status']}';
                final date = DateTime.tryParse('${r['requestedAt']}');
                return CardTile(
                  leading: RoleIconTile(icon: Icons.payments_outlined, color: context.tone(status == 'DISBURSED' ? Tone.warning : status == 'SETTLED' ? Tone.success : Tone.primary), size: 40),
                  title: Text(formatCurrency(amount)),
                  subtitle: Text(
                    '${date == null ? '' : DateFormat('d MMM yyyy', 'id_ID').format(date.toLocal())}, '
                    '${r['installments']}x ${formatCurrency((r['monthlyInstallment'] as num?) ?? 0)}'
                    '${status == 'DISBURSED' ? '\nSisa ${formatCurrency(amount - repaid)}' : ''}'
                    '${r['decisionNote'] != null ? '\n${r['decisionNote']}' : ''}',
                  ),
                  isThreeLine: status == 'DISBURSED' || r['decisionNote'] != null,
                  trailing: Text(_statusLabel[status] ?? status, style: const TextStyle(fontWeight: FontWeight.w700)),
                );
              },
            ),
          ),
        ),
        Positioned(
          left: Gap.page,
          right: Gap.page,
          bottom: Gap.page,
          child: FilledButton.icon(
            onPressed: open ? null : _request,
            icon: const Icon(Icons.add),
            label: Text(open ? 'Masih ada kasbon berjalan' : 'Ajukan kasbon'),
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
          ),
        ),
      ],
    );
  }
}

class _RequestSheet extends StatefulWidget {
  const _RequestSheet();

  @override
  State<_RequestSheet> createState() => _RequestSheetState();
}

class _RequestSheetState extends State<_RequestSheet> {
  final _amount = TextEditingController();
  final _reason = TextEditingController();
  int _months = 1;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _amount.dispose();
    _reason.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final amount = int.tryParse(_amount.text.trim());
    if (amount == null || amount < 1000) {
      setState(() => _error = 'Isi jumlah minimal Rp 1.000');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ApiClient.instance.post('/api/cash-advance/me', data: {
        'amount': amount,
        'installments': _months,
        'reason': _reason.text.trim(),
      });
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = e.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final amount = int.tryParse(_amount.text.trim()) ?? 0;
    return Padding(
      padding: EdgeInsets.fromLTRB(Gap.lg, Gap.lg, Gap.lg, MediaQuery.of(context).viewInsets.bottom + Gap.lg),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Ajukan kasbon', style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: Gap.md),
          TextField(
            controller: _amount,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            decoration: const InputDecoration(labelText: 'Jumlah (Rp)'),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: Gap.md),
          DropdownButtonFormField<int>(
            initialValue: _months,
            decoration: const InputDecoration(labelText: 'Dicicil lewat gaji'),
            items: [for (var m = 1; m <= 12; m++) DropdownMenuItem(value: m, child: Text('$m bulan'))],
            onChanged: (v) => setState(() => _months = v ?? 1),
          ),
          if (amount > 0)
            Padding(
              padding: const EdgeInsets.only(top: Gap.xs),
              child: Text('Cicilan per bulan ${formatCurrency((amount / _months).ceil())}', style: Theme.of(context).textTheme.bodySmall),
            ),
          const SizedBox(height: Gap.md),
          TextField(controller: _reason, maxLength: 255, decoration: const InputDecoration(labelText: 'Alasan (opsional)')),
          if (_error != null) Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
          const SizedBox(height: Gap.md),
          FilledButton(
            onPressed: _busy ? null : _submit,
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
            child: _busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Ajukan'),
          ),
        ],
      ),
    );
  }
}
