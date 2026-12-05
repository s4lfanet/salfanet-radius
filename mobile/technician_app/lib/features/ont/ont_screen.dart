import 'package:flutter/material.dart';

import '../../core/widgets/azure.dart';
import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/state_views.dart';

/// ONT removal tasks assigned to this technician.
class OntScreen extends StatefulWidget {
  const OntScreen({super.key});

  @override
  State<OntScreen> createState() => _OntScreenState();
}

class _OntScreenState extends State<OntScreen> {
  List<Map<String, dynamic>> _rows = const [];
  String? _error;
  bool _loading = true;
  String _status = 'PENDING';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/ont-removal-tasks', query: {'status': _status});
      if (!mounted) return;
      setState(() {
        _rows = maps(res is Map ? res['tasks'] : null);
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

  Future<void> _act(Map<String, dynamic> t, bool complete) async {
    final notes = await askReason(
      context,
      title: complete ? 'ONT sudah dicabut?' : 'Batalkan tugas?',
      label: complete ? 'Catatan (boleh kosong)' : 'Alasan pembatalan',
      confirmLabel: complete ? 'Sudah dicabut' : 'Batalkan tugas',
      required: !complete,
      destructive: !complete,
    );
    if (notes == null || !mounted) return;
    final ok = await runAction(context, () async {
      await ApiClient.instance.patch('/api/technician/ont-removal-tasks/${t['id']}', data: {'action': complete ? 'complete' : 'cancel', 'notes': notes});
    }, success: complete ? 'Tugas selesai' : 'Tugas dibatalkan');
    if (ok) _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Tugas cabut ONT')),
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.all(Gap.page),
            child: SegmentedButton<String>(
              showSelectedIcon: false,
              segments: const [
                ButtonSegment(value: 'PENDING', label: Text('Menunggu', maxLines: 1, softWrap: false)),
                ButtonSegment(value: 'COMPLETED', label: Text('Selesai', maxLines: 1, softWrap: false)),
                ButtonSegment(value: 'CANCELLED', label: Text('Batal', maxLines: 1, softWrap: false)),
              ],
              selected: {_status},
              onSelectionChanged: (s) {
                setState(() {
                  _status = s.first;
                  _loading = true;
                });
                _load();
              },
            ),
          ),
          Expanded(
            child: DataStateView(
              loading: _loading,
              error: _error,
              isEmpty: _rows.isEmpty,
              emptyIcon: Icons.router_outlined,
              emptyMessage: 'Tidak ada tugas.',
              onRetry: _load,
              child: RefreshIndicator(
                onRefresh: _load,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: Gap.page),
                  itemCount: _rows.length,
                  separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
                  itemBuilder: (context, i) {
                    final t = _rows[i];
                    final phone = str(t['phone'], '');
                    return Card(
                      child: Padding(
                      padding: const EdgeInsets.all(Gap.md),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(str(t['customerName']), style: const TextStyle(fontWeight: FontWeight.w700)),
                        Text('${str(t['username'])} · ${str(t['address'])}'),
                        if (_status == 'PENDING')
                          Wrap(spacing: Gap.sm, children: [
                            if (phone.isNotEmpty) TextButton.icon(onPressed: () => openLink(context, Uri(scheme: 'tel', path: phone)), icon: const Icon(Icons.call, size: 18), label: const Text('Telepon')),
                            TextButton(onPressed: () => _act(t, true), child: const Text('Sudah dicabut')),
                            TextButton(onPressed: () => _act(t, false), child: const Text('Batalkan')),
                          ]),
                      ]),
                    ));
                  },
                ),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}
