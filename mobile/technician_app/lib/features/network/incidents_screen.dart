import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/formatters.dart' show formatDateTime;
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/azure.dart';
import '../../core/widgets/state_views.dart';

const _statusLabel = {
  'open': 'Baru',
  'acknowledged': 'Diterima',
  'en_route': 'Menuju lokasi',
  'on_site': 'Di lokasi',
  'resolved': 'Selesai',
};

const _nodeLabel = {'OTB': 'OTB', 'JOINT_CLOSURE': 'JC', 'ODC': 'ODC', 'ODP': 'ODP', 'OLT': 'OLT'};

const _actionLabel = {
  'opened': 'Insiden dibuka',
  'status': 'Status diubah',
  'resolved': 'Diselesaikan',
  'auto_resolved': 'Pulih otomatis',
  'assigned': 'Ditugaskan',
  'escalated': 'Dieskalasi ke admin',
  'ttr_reminder': 'Pengingat target perbaikan',
  'note': 'Catatan',
};

/// Tombol berikutnya per status; selesai bisa dari status mana pun.
const _next = {
  'open': [('acknowledged', 'Terima')],
  'acknowledged': [('en_route', 'Menuju lokasi')],
  'en_route': [('on_site', 'Sampai di lokasi')],
  'on_site': <(String, String)>[],
};

Color _statusColor(String s) => switch (s) {
      'open' => Colors.red,
      'acknowledged' => Colors.orange,
      'resolved' => Colors.green,
      _ => Colors.blue,
    };

/// Gangguan FTTH aktif di wilayah teknisi: satu baris per titik (ODC/ODP/OTB) yang ONU-nya mati bersamaan.
class IncidentsTab extends StatefulWidget {
  const IncidentsTab({super.key});
  @override
  State<IncidentsTab> createState() => _IncidentsTabState();
}

class _IncidentsTabState extends State<IncidentsTab> {
  List<Map<String, dynamic>> rows = const [];
  String? error;
  bool loading = true;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/incidents');
      if (!mounted) return;
      setState(() {
        rows = maps(res is Map ? res['incidents'] : null);
        error = null;
        loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        error = e.message;
        loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return DataStateView(
      loading: loading,
      error: error,
      isEmpty: rows.isEmpty,
      emptyIcon: Icons.check_circle_outline,
      emptyMessage: 'Tidak ada gangguan aktif di wilayah Anda.',
      onRetry: load,
      child: RefreshIndicator(
        onRefresh: load,
        child: ListView.separated(
          padding: const EdgeInsets.all(Gap.page),
          itemCount: rows.length,
          separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
          itemBuilder: (context, i) {
            final r = rows[i];
            final status = str(r['status'], 'open');
            return CardTile(
              leading: RoleIconTile(icon: Icons.warning_amber_rounded, color: _statusColor(status), size: 40),
              title: Text('${_nodeLabel[str(r['nodeType'], '')] ?? ''} ${str(r['nodeName'])}', style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text('${str(r['downCount'], '0')} dari ${str(r['totalCount'], '0')} ONU mati${r['assignedToMe'] == true ? ' · untuk Anda' : r['assigneeName'] != null ? ' · ${str(r['assigneeName'])}' : ''}'),
              trailing: Pill(_statusLabel[status] ?? status, color: _statusColor(status)),
              onTap: () async {
                await Navigator.of(context).push(MaterialPageRoute(builder: (_) => IncidentDetailScreen(id: str(r['id'], ''))));
                load();
              },
            );
          },
        ),
      ),
    );
  }
}

class IncidentDetailScreen extends StatefulWidget {
  const IncidentDetailScreen({super.key, required this.id});
  final String id;
  @override
  State<IncidentDetailScreen> createState() => _IncidentDetailScreenState();
}

class _IncidentDetailScreenState extends State<IncidentDetailScreen> {
  Map<String, dynamic>? incident;
  List<Map<String, dynamic>> customers = const [];
  String? error;
  bool loading = true;
  bool busy = false;
  final _note = TextEditingController();

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/incidents/${widget.id}');
      if (!mounted) return;
      setState(() {
        incident = res is Map && res['incident'] is Map ? Map<String, dynamic>.from(res['incident'] as Map) : null;
        customers = maps(res is Map ? res['customers'] : null);
        error = null;
        loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        error = e.message;
        loading = false;
      });
    }
  }

  Future<void> _send({String? status}) async {
    final note = _note.text.trim();
    setState(() => busy = true);
    try {
      await ApiClient.instance.post('/api/technician/incidents/${widget.id}', data: {if (status != null) 'status': status, if (note.isNotEmpty) 'note': note});
      _note.clear();
      await load();
    } on ApiException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final inc = incident;
    final status = inc == null ? 'open' : str(inc['status'], 'open');
    final actions = _next[status] ?? const <(String, String)>[];
    final logs = maps(inc?['logs']);
    return Scaffold(
      appBar: AppBar(title: const Text('Gangguan')),
      body: SafeArea(
        child: DataStateView(
          loading: loading,
          error: error,
          isEmpty: inc == null,
          emptyIcon: Icons.search_off,
          emptyMessage: 'Insiden tidak ditemukan.',
          onRetry: load,
          child: inc == null
              ? const SizedBox.shrink()
              : ListView(padding: const EdgeInsets.all(Gap.page), children: [
                  Row(children: [
                    Expanded(child: Text(str(inc['title']), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
                    const SizedBox(width: Gap.sm),
                    Pill(_statusLabel[status] ?? status, color: _statusColor(status)),
                  ]),
                  const SizedBox(height: Gap.md),
                  if (status != 'resolved') ...[
                    TextField(controller: _note, minLines: 1, maxLines: 3, decoration: const InputDecoration(hintText: 'Catatan (opsional)')),
                    const SizedBox(height: Gap.sm),
                    Wrap(spacing: Gap.sm, runSpacing: Gap.sm, children: [
                      for (final a in actions) FilledButton(onPressed: busy ? null : () => _send(status: a.$1), child: Text(a.$2)),
                      OutlinedButton(onPressed: busy ? null : () => _send(status: 'resolved'), child: const Text('Selesaikan')),
                      if (_note.text.isNotEmpty) TextButton(onPressed: busy ? null : () => _send(), child: const Text('Simpan catatan')),
                    ]),
                    const SizedBox(height: Gap.lg),
                  ],
                  SectionCard(title: 'Pelanggan terdampak (${customers.length})', children: [
                    if (customers.isEmpty) const Text('Semua ONU di titik ini sudah online.'),
                    for (final c in customers)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: Gap.xs),
                        child: Text('${str(c['name'], str(c['username']))} · ${str(c['odpName'])} #${str(c['portNumber'], '-')}'),
                      ),
                  ]),
                  const SizedBox(height: Gap.md),
                  SectionCard(title: 'Riwayat', children: [
                    for (final l in logs)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: Gap.xs),
                        child: Text(
                          '${formatDateTime(DateTime.tryParse(str(l['createdAt'], ''))?.toLocal() ?? DateTime.now())}  ${_actionLabel[str(l['action'], '')] ?? str(l['action'])}'
                          '${l['actorName'] != null ? ' · ${str(l['actorName'])}' : ''}${l['note'] != null ? '\n${str(l['note'])}' : ''}',
                        ),
                      ),
                  ]),
                ]),
        ),
      ),
    );
  }
}
