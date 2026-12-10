import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/widgets/azure.dart';
import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/state_views.dart';
import 'notification_bell.dart';

/// Recent things sent to this technician: tickets assigned to them, ONT removal tasks and FTTH incidents in their areas.
/// The same list as the web portal's bell, over the last 7 days.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<Map<String, dynamic>> _rows = const [];
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    markNotificationsSeen();
    _load();
  }

  Future<void> _load() async {
    try {
      final since = DateTime.now().toUtc().subtract(const Duration(days: 7)).toIso8601String();
      final res = await ApiClient.instance.get('/api/technician/notifications', query: {'since': since});
      final list = (res is Map ? res['notifications'] : null) as List? ?? const [];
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
    return Scaffold(
      appBar: AppBar(title: const Text('Notifikasi')),
      body: SafeArea(
        child: DataStateView(
          loading: _loading,
          error: _error,
          isEmpty: _rows.isEmpty,
          emptyIcon: Icons.notifications_none,
          emptyMessage: 'Belum ada notifikasi dalam 7 hari terakhir.',
          onRetry: _load,
          child: RefreshIndicator(
            onRefresh: _load,
            child: ListView.separated(
              padding: const EdgeInsets.all(Gap.page),
              itemCount: _rows.length,
              separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
              itemBuilder: (context, i) {
                final n = _rows[i];
                final d = DateTime.tryParse('${n['createdAt']}');
                final ont = '${n['type']}' == 'ont_task';
                final incident = '${n['type']}' == 'network_incident';
                return CardTile(
                  leading: RoleIconTile(icon: incident ? Icons.warning_amber_rounded : ont ? Icons.router_outlined : Icons.confirmation_number_outlined, color: context.tone(incident ? Tone.danger : ont ? Tone.accent : Tone.primary), size: 40),
                  title: Text('${n['title']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${n['message']}${d == null ? '' : '\n${DateFormat('d MMM, HH:mm', 'id_ID').format(d.toLocal())}'}'),
                  isThreeLine: d != null,
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}
