import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/widgets/azure.dart';
import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/state_views.dart';

const _statusLabel = {
  'PRESENT': 'Hadir',
  'LATE': 'Terlambat',
  'LEAVE': 'Izin',
  'SICK': 'Sakit',
  'ABSENT': 'Alpha',
  'OFF': 'Libur',
};

String _clock(dynamic iso) {
  final d = DateTime.tryParse('${iso ?? ''}');
  return d == null ? '-' : DateFormat('HH:mm').format(d.toLocal());
}

/// The last 14 attendance records.
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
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
      final res = await ApiClient.instance.get('/api/attendance/me');
      final list = (res is Map ? res['history'] : null) as List? ?? const [];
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

  @override
  Widget build(BuildContext context) {
    return DataStateView(
      loading: _loading,
      error: _error,
      isEmpty: _rows.isEmpty,
      emptyIcon: Icons.history,
      emptyMessage: 'Belum ada riwayat absen.',
      onRetry: _load,
      child: RefreshIndicator(
        onRefresh: _load,
        child: ListView.separated(
          padding: const EdgeInsets.all(Gap.page),
          itemCount: _rows.length + 1,
          separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
          itemBuilder: (context, i) {
            if (i == 0) {
              return Padding(
                padding: const EdgeInsets.only(bottom: Gap.md),
                child: Text('Riwayat absen', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
              );
            }
            final r = _rows[i - 1];
            final date = DateTime.tryParse('${r['workDate']}');
            final late = (r['lateMinutes'] as num?)?.toInt() ?? 0;
            return CardTile(
              leading: RoleIconTile(icon: r['checkOutAt'] != null ? Icons.event_available_rounded : Icons.event_note_rounded, color: context.tone(r['checkOutAt'] != null ? Tone.success : Tone.warning), size: 40),
              title: Text(date == null ? '${r['workDate']}' : DateFormat('EEE, d MMM yyyy', 'id_ID').format(date)),
              subtitle: Text(
                'Masuk ${_clock(r['checkInAt'])}, pulang ${_clock(r['checkOutAt'])}${late > 0 ? ', telat $late menit' : ''}'
                '${r['shiftName'] != null ? '\n${r['shiftName']}' : ''}',
              ),
              isThreeLine: r['shiftName'] != null,
              trailing: Text(_statusLabel['${r['status']}'] ?? '${r['status']}', style: const TextStyle(fontWeight: FontWeight.w700)),
            );
          },
        ),
      ),
    );
  }
}
