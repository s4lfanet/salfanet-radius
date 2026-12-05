import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import 'dart:convert';

import '../../core/api/api_client.dart';
import '../../core/media/photos.dart';
import '../../core/ui/helpers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/azure.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/state_views.dart';

const _statusLabel = {
  'OPEN': 'Baru',
  'IN_PROGRESS': 'Dikerjakan',
  'WAITING_CUSTOMER': 'Menunggu pelanggan',
  'RESOLVED': 'Selesai',
  'CLOSED': 'Ditutup',
};

const _priorityLabel = {
  'LOW': 'Rendah',
  'MEDIUM': 'Sedang',
  'HIGH': 'Tinggi',
  'URGENT': 'Mendesak',
};

String _stamp(dynamic iso) {
  final d = DateTime.tryParse('${iso ?? ''}');
  return d == null ? '-' : DateFormat('d MMM, HH:mm', 'id_ID').format(d.toLocal());
}

/// Tickets assigned to this technician, plus open tickets nobody has taken yet.
class TicketsScreen extends StatefulWidget {
  const TicketsScreen({super.key});

  @override
  State<TicketsScreen> createState() => _TicketsScreenState();
}

class _TicketsScreenState extends State<TicketsScreen> {
  List<Map<String, dynamic>> _rows = const [];
  String? _error;
  bool _loading = true;
  bool _mine = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/tickets', query: {if (_mine) 'mine': 'true'});
      final list = (res is Map ? res['tickets'] : null) as List? ?? const [];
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

  Future<void> _open(Map<String, dynamic> t) async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => TicketDetailScreen(ticket: t)));
    if (mounted) _load();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(Gap.page, Gap.page, Gap.page, Gap.sm),
          child: Row(
            children: [
              Expanded(child: Text('Tiket', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800))),
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: true, label: Text('Milik saya')),
                  ButtonSegment(value: false, label: Text('Semua')),
                ],
                selected: {_mine},
                onSelectionChanged: (s) {
                  setState(() {
                    _mine = s.first;
                    _loading = true;
                  });
                  _load();
                },
              ),
            ],
          ),
        ),
        Expanded(
          child: DataStateView(
            loading: _loading,
            error: _error,
            isEmpty: _rows.isEmpty,
            emptyIcon: Icons.confirmation_number_outlined,
            emptyMessage: _mine ? 'Belum ada tiket untuk Anda.' : 'Tidak ada tiket.',
            onRetry: _load,
            child: RefreshIndicator(
              onRefresh: _load,
              child: ListView.separated(
                padding: const EdgeInsets.fromLTRB(Gap.page, Gap.sm, Gap.page, Gap.page),
                itemCount: _rows.length,
                separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
                itemBuilder: (context, i) {
                  final t = _rows[i];
                  final who = [t['customerName'], t['customerPhone']].where((e) => e != null && '$e'.isNotEmpty).join(' · ');
                  final sub = '#${t['ticketNumber']}${t['areaName'] != null && '${t['areaName']}'.isNotEmpty ? ' · Area ${t['areaName']}' : ''}';
                  final muted = TextStyle(fontSize: 12.5, color: context.colors.onSurfaceVariant);
                  return Card(
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: () => _open(t),
                      child: Padding(
                        padding: const EdgeInsets.all(Gap.md),
                        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text('${t['subject']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                              const SizedBox(height: 2),
                              Text(sub, style: muted),
                              if (who.isNotEmpty) Text(who, maxLines: 1, overflow: TextOverflow.ellipsis, style: muted),
                            ]),
                          ),
                          const SizedBox(width: Gap.sm),
                          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                            StatusBadge('${t['status']}', label: _statusLabel['${t['status']}']),
                            const SizedBox(height: 4),
                            Text(_priorityLabel['${t['priority']}'] ?? '${t['priority']}', style: muted),
                          ]),
                        ]),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ],
    );
  }
}

List<String> _attachments(dynamic raw) {
  try {
    final v = raw is String ? jsonDecode(raw) : raw;
    return v is List ? v.whereType<String>().toList() : const [];
  } catch (_) {
    return const [];
  }
}

/// One ticket: the conversation, taking the ticket, changing its status, and replying.
class TicketDetailScreen extends StatefulWidget {
  const TicketDetailScreen({super.key, required this.ticket});
  final Map<String, dynamic> ticket;

  @override
  State<TicketDetailScreen> createState() => _TicketDetailScreenState();
}

class _TicketDetailScreenState extends State<TicketDetailScreen> {
  late Map<String, dynamic> _ticket = Map<String, dynamic>.from(widget.ticket);
  List<Map<String, dynamic>> _messages = const [];
  String? _error;
  bool _loading = true;
  bool _internal = false;
  bool _sending = false;
  final List<String> _photos = [];
  final _text = TextEditingController();

  String get _id => '${_ticket['id']}';
  String get _status => '${_ticket['status']}';
  bool get _taken => _ticket['assignedToId'] != null;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/tickets', query: {'ticketId': _id});
      final list = res is List ? res : const [];
      if (!mounted) return;
      setState(() {
        _messages = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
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

  Future<void> _patch(Map<String, dynamic> body, {required String success}) async {
    final ok = await runAction(context, () async {
      final res = await ApiClient.instance.patch('/api/technician/tickets', data: {'ticketId': _id, ...body});
      if (res is Map && res['ticket'] is Map) {
        _ticket = {..._ticket, ...Map<String, dynamic>.from(res['ticket'] as Map)};
      }
    }, success: success);
    if (ok && mounted) {
      setState(() {});
      _load();
    }
  }

  Future<void> _claim() async {
    final ok = await confirmAction(context, title: 'Ambil tiket ini?', message: 'Tiket menjadi tanggung jawab Anda dan statusnya Dikerjakan.', confirmLabel: 'Ambil tiket');
    if (!ok || !mounted) return;
    await _patch({'action': 'claim'}, success: 'Tiket diambil');
  }

  Future<void> _setStatus() async {
    final options = _statusLabel.keys.where((s) => s != _status).toList();
    final picked = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final s in options) ListTile(title: Text(_statusLabel[s]!), onTap: () => Navigator.pop(ctx, s)),
          ],
        ),
      ),
    );
    if (picked == null || !mounted) return;
    if (picked == 'RESOLVED' || picked == 'CLOSED') {
      final ok = await confirmAction(context, title: 'Ubah status ke ${_statusLabel[picked]}?', message: 'Pelanggan mendapat pemberitahuan.', confirmLabel: 'Ubah status');
      if (!ok || !mounted) return;
    }
    await _patch({'action': 'update_status', 'status': picked}, success: 'Status diubah');
  }

  Future<void> _addPhoto() async {
    if (_photos.length >= 5) return showToast(context, 'Maksimal 5 foto per pesan.');
    try {
      final path = await pickPhoto();
      if (path != null && mounted) setState(() => _photos.add(path));
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    }
  }

  Future<void> _send() async {
    final msg = _text.text.trim();
    if ((msg.isEmpty && _photos.isEmpty) || _sending) return;
    setState(() => _sending = true);
    final ok = await runAction(context, () async {
      final urls = <String>[for (final path in _photos) await uploadPhoto(path, 'ticket')];
      await ApiClient.instance.patch('/api/technician/tickets', data: {'ticketId': _id, 'action': 'reply', 'message': msg, 'isInternal': _internal, if (urls.isNotEmpty) 'attachments': urls});
    });
    if (!mounted) return;
    setState(() => _sending = false);
    if (ok) {
      _text.clear();
      setState(() => _photos.clear());
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = _ticket;
    // The list only holds tickets that are free or ours, so a taken ticket here is ours.
    final canWork = _taken;
    return Scaffold(
      appBar: AppBar(title: Text('#${t['ticketNumber']}')),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Gap.page, Gap.sm, Gap.page, Gap.sm),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(Gap.md),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${t['subject']}', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                      const SizedBox(height: Gap.sm),
                      Wrap(spacing: Gap.sm, runSpacing: Gap.xs, crossAxisAlignment: WrapCrossAlignment.center, children: [
                        StatusBadge(_status, label: _statusLabel[_status]),
                        Text('${_priorityLabel['${t['priority']}'] ?? t['priority']}', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: context.colors.onSurfaceVariant)),
                      ]),
                      if (t['customerName'] != null) ...[
                        const SizedBox(height: Gap.sm),
                        Text('${t['customerName']}${t['customerPhone'] != null ? ' · ${t['customerPhone']}' : ''}', style: const TextStyle(fontWeight: FontWeight.w600)),
                      ],
                      if (t['description'] != null && '${t['description']}'.isNotEmpty) ...[
                        const SizedBox(height: Gap.xs),
                        Text('${t['description']}', style: TextStyle(color: context.colors.onSurfaceVariant)),
                      ],
                      if (!_taken || canWork) ...[
                        const SizedBox(height: Gap.md),
                        Wrap(spacing: Gap.sm, runSpacing: Gap.sm, children: [
                          if (!_taken) FilledButton.icon(onPressed: _claim, icon: const Icon(Icons.assignment_ind_outlined), label: const Text('Ambil tiket')),
                          if (canWork) OutlinedButton.icon(onPressed: _setStatus, icon: const Icon(Icons.swap_horiz), label: const Text('Ubah status')),
                        ]),
                      ],
                    ],
                  ),
                ),
              ),
            ),
            Expanded(
              child: DataStateView(
                loading: _loading,
                error: _error,
                isEmpty: _messages.isEmpty,
                emptyIcon: Icons.forum_outlined,
                emptyMessage: 'Belum ada percakapan.',
                onRetry: _load,
                child: RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.builder(
                    padding: const EdgeInsets.all(Gap.page),
                    itemCount: _messages.length,
                    itemBuilder: (context, i) {
                      final m = _messages[i];
                      final system = '${m['senderType']}' == 'SYSTEM';
                      final internal = m['isInternal'] == true;
                      final staff = '${m['senderType']}' != 'CUSTOMER' && !system;
                      final bg = system
                          ? context.colors.surfaceContainerHighest
                          : internal
                              ? context.tone(Tone.warning).withValues(alpha: 0.12)
                              : staff
                                  ? context.tone(Tone.primary).withValues(alpha: 0.12)
                                  : context.colors.surface;
                      return Align(
                        alignment: staff ? Alignment.centerRight : Alignment.centerLeft,
                        child: ConstrainedBox(
                          constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.86),
                          child: Container(
                            margin: const EdgeInsets.only(bottom: Gap.md),
                            padding: const EdgeInsets.all(Gap.md),
                            decoration: BoxDecoration(
                              color: bg,
                              borderRadius: BorderRadius.circular(AppTheme.radiusCard),
                              border: Border.all(color: context.colors.outlineVariant),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${m['senderName'] ?? ''} · ${_stamp(m['createdAt'])}${internal ? ' · catatan internal' : ''}',
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                                const SizedBox(height: 2),
                                Text('${m['message']}', style: system ? const TextStyle(fontStyle: FontStyle.italic) : null),
                                for (final url in _attachments(m['attachments']))
                                  TextButton.icon(
                                    onPressed: () => openLink(context, Uri.parse('${ApiClient.instance.baseUrl}$url')),
                                    icon: const Icon(Icons.image_outlined, size: 18),
                                    label: const Text('Lihat foto'),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
            if (canWork && _status != 'CLOSED')
              Container(
                decoration: BoxDecoration(color: context.colors.surface, border: Border(top: BorderSide(color: context.colors.outlineVariant))),
                padding: const EdgeInsets.fromLTRB(Gap.page, Gap.xs, Gap.page, Gap.sm),
                child: Column(
                  children: [
                    Row(children: [
                      Checkbox(value: _internal, onChanged: (v) => setState(() => _internal = v ?? false)),
                      const Expanded(child: Text('Catatan internal (pelanggan tidak melihat)')),
                    ]),
                    Row(children: [
                      IconButton(onPressed: _sending ? null : _addPhoto, icon: Badge(isLabelVisible: _photos.isNotEmpty, label: Text('${_photos.length}'), child: const Icon(Icons.photo_camera_outlined)), tooltip: 'Tambah foto'),
                      Expanded(child: TextField(controller: _text, minLines: 1, maxLines: 4, decoration: const InputDecoration(hintText: 'Tulis balasan'))),
                      IconButton(onPressed: _sending ? null : _send, icon: const Icon(Icons.send_rounded), tooltip: 'Kirim'),
                    ]),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
