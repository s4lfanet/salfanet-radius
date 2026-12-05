import 'package:flutter/material.dart';

import '../../core/widgets/azure.dart';
import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/state_views.dart';

/// ONT / router devices known to GenieACS (TR-069), with reboot and Wi-Fi change.
class GenieacsScreen extends StatefulWidget {
  const GenieacsScreen({super.key});

  @override
  State<GenieacsScreen> createState() => _GenieacsScreenState();
}

class _GenieacsScreenState extends State<GenieacsScreen> {
  List<Map<String, dynamic>> _rows = const [];
  String? _error;
  bool _loading = true;
  String _q = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/genieacs/devices');
      if (res is Map && res['success'] == false && res['error'] != null) throw ApiException('${res['error']}');
      if (!mounted) return;
      setState(() {
        _rows = maps(res is Map ? res['devices'] : null);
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
    final q = _q.toLowerCase();
    final rows = q.isEmpty
        ? _rows
        : _rows.where((d) => ['serialNumber', 'pppoeUsername', 'ssid', 'model', 'macAddress'].any((k) => str(d[k], '').toLowerCase().contains(q))).toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Perangkat ONT (GenieACS)')),
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.all(Gap.page),
            child: TextField(
              decoration: const InputDecoration(hintText: 'Cari serial, username, SSID', prefixIcon: Icon(Icons.search)),
              onChanged: (v) => setState(() => _q = v),
            ),
          ),
          Expanded(
            child: DataStateView(
              loading: _loading,
              error: _error,
              isEmpty: rows.isEmpty,
              emptyIcon: Icons.router_outlined,
              emptyMessage: 'Tidak ada perangkat.',
              onRetry: _load,
              child: RefreshIndicator(
                onRefresh: _load,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: Gap.page),
                  itemCount: rows.length,
                  separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
                  itemBuilder: (context, i) {
                    final d = rows[i];
                    final online = str(d['status'], '').toLowerCase() == 'online';
                    final c = context.tone(online ? Tone.success : Tone.danger);
                    return Card(
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => DeviceScreen(deviceId: str(d['_id'], '')))),
                        child: Padding(
                          padding: const EdgeInsets.all(Gap.md),
                          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            RoleIconTile(icon: online ? Icons.router_rounded : Icons.router_outlined, color: c, size: 44),
                            const SizedBox(width: Gap.md),
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(str(d['pppoeUsername'], str(d['serialNumber'])), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700)),
                                const SizedBox(height: 2),
                                Text('${str(d['model'])} · SSID ${str(d['ssid'])}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                                const SizedBox(height: 6),
                                Wrap(spacing: Gap.md, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
                                  SignalChip(str(d['rxPower'], '')),
                                  Row(mainAxisSize: MainAxisSize.min, children: [
                                    Icon(Icons.devices_other_rounded, size: 15, color: context.colors.onSurfaceVariant),
                                    const SizedBox(width: 4),
                                    Text('${str(d['userConnected'], '0')} perangkat', style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                                  ]),
                                ]),
                              ]),
                            ),
                            const SizedBox(width: Gap.sm),
                            StatusBadge(online ? 'online' : 'offline', label: online ? 'Online' : 'Offline'),
                          ]),
                        ),
                      ),
                    );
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

class DeviceScreen extends StatefulWidget {
  const DeviceScreen({super.key, required this.deviceId});
  final String deviceId;

  @override
  State<DeviceScreen> createState() => _DeviceScreenState();
}

class _DeviceScreenState extends State<DeviceScreen> {
  Map<String, dynamic>? _d;
  String? _error;
  bool _loading = true;

  String get _path => '/api/technician/genieacs/devices/${Uri.encodeComponent(widget.deviceId)}';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get(_path);
      final d = res is Map ? res['device'] : null;
      if (!mounted) return;
      setState(() {
        _d = d is Map ? Map<String, dynamic>.from(d) : null;
        _error = _d == null ? 'Perangkat tidak ditemukan.' : null;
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

  Future<void> _reboot() async {
    final ok = await confirmAction(context, title: 'Reboot perangkat?', message: 'Koneksi pelanggan putus sekitar satu sampai dua menit.', confirmLabel: 'Reboot', destructive: true);
    if (!ok || !mounted) return;
    await runAction(context, () async {
      await ApiClient.instance.post(_path, data: {'action': 'reboot'});
    }, success: 'Perintah reboot dikirim');
  }

  Future<void> _wifi(Map<String, dynamic> w) async {
    final ssid = TextEditingController(text: str(w['ssid'], ''));
    final pass = TextEditingController();
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Ubah Wi-Fi'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(controller: ssid, decoration: const InputDecoration(labelText: 'Nama Wi-Fi (SSID)')),
          TextField(controller: pass, decoration: const InputDecoration(labelText: 'Password baru (kosongkan bila tetap)')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Batal')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Simpan')),
        ],
      ),
    );
    final newSsid = ssid.text.trim(), newPass = pass.text;
    ssid.dispose();
    pass.dispose();
    if (go != true || !mounted) return;
    if (newPass.isNotEmpty && newPass.length < 8) return showToast(context, 'Password Wi-Fi minimal 8 karakter.');
    await runAction(context, () async {
      await ApiClient.instance.post(_path, data: {
        'action': 'setWifi',
        'wifiIndex': w['index'] ?? w['wifiIndex'] ?? 1,
        if (newSsid.isNotEmpty) 'ssid': newSsid,
        if (newPass.isNotEmpty) 'wifiPassword': newPass,
      });
    }, success: 'Pengaturan Wi-Fi dikirim');
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final d = _d;
    return Scaffold(
      appBar: AppBar(title: const Text('Detail perangkat')),
      body: SafeArea(
        child: DataStateView(
          loading: _loading,
          error: _error,
          isEmpty: d == null,
          emptyIcon: Icons.router_outlined,
          emptyMessage: 'Perangkat tidak ditemukan.',
          onRetry: _load,
          child: d == null
              ? const SizedBox.shrink()
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(padding: const EdgeInsets.all(Gap.page), children: [
                    _DeviceHeader(d: d, onReboot: _reboot),
                    const SizedBox(height: Gap.md),
                    SectionCard(title: 'Informasi perangkat', children: [
                      InfoRow('Username PPPoE', str(d['pppoeUsername'])),
                      InfoRow('Serial', str(d['serialNumber'])),
                      InfoRow('Produsen', str(d['manufacturer'])),
                      InfoRow('Model', str(d['model'])),
                      InfoRow('Firmware', str(d['softwareVersion'])),
                      InfoRow('Uptime', _uptime(d['uptime'])),
                    ]),
                    const SizedBox(height: Gap.md),
                    SectionCard(title: 'Jaringan', children: [
                      InfoRow('IP PPPoE', str(d['pppoeIP'])),
                      InfoRow('IP TR-069', str(d['tr069IP'])),
                      InfoRow('Perangkat tersambung', str(d['totalConnected'])),
                    ]),
                    const SizedBox(height: Gap.md),
                    SectionCard(title: 'Wi-Fi', children: [
                      if (maps(d['wlanConfigs']).isEmpty) const InfoRow('Wi-Fi', 'Tidak ada data'),
                      for (final w in maps(d['wlanConfigs']))
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 2),
                          child: Row(children: [
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(str(w['ssid']), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                                Text('Indeks ${str(w['index'] ?? w['wifiIndex'], '1')}${w['totalAssociations'] != null ? ' · ${str(w['totalAssociations'], '0')} klien' : ''}', style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                              ]),
                            ),
                            TextButton.icon(onPressed: () => _wifi(w), icon: const Icon(Icons.edit_outlined, size: 18), label: const Text('Ubah')),
                          ]),
                        ),
                    ]),
                  ]),
                ),
        ),
      ),
    );
  }
}

/// Ringkasan perangkat: status, sinyal RX/TX, dan tombol reboot.
class _DeviceHeader extends StatelessWidget {
  const _DeviceHeader({required this.d, required this.onReboot});
  final Map<String, dynamic> d;
  final VoidCallback onReboot;

  @override
  Widget build(BuildContext context) {
    final online = str(d['status'], '').toLowerCase() == 'online';
    final muted = context.colors.onSurfaceVariant;
    Widget kpi(String label, Widget value) => Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: TextStyle(fontSize: 11.5, color: muted)),
            const SizedBox(height: 4),
            value,
          ]),
        );
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Gap.lg),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            RoleIconTile(icon: Icons.router_rounded, color: context.tone(online ? Tone.success : Tone.danger), size: 48),
            const SizedBox(width: Gap.md),
            Expanded(child: Text(str(d['pppoeUsername'], str(d['serialNumber'])), maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800))),
            StatusBadge(online ? 'online' : 'offline', label: online ? 'Online' : 'Offline'),
          ]),
          const SizedBox(height: Gap.lg),
          Row(children: [
            kpi('Daya RX', SignalChip(str(d['rxPower'], ''))),
            kpi('Daya TX', SignalChip(str(d['txPower'], ''), graded: false)),
          ]),
          const SizedBox(height: Gap.lg),
          SizedBox(width: double.infinity, child: OutlinedButton.icon(onPressed: onReboot, icon: const Icon(Icons.restart_alt_rounded), label: const Text('Reboot perangkat'))),
        ]),
      ),
    );
  }
}

/// GenieACS mengirim uptime dalam detik; tampilkan sebagai hari/jam/menit.
String _uptime(dynamic v) {
  final sec = int.tryParse('$v');
  if (sec == null) return str(v);
  final d = sec ~/ 86400, h = (sec % 86400) ~/ 3600, m = (sec % 3600) ~/ 60;
  if (d > 0) return '$d hari $h jam';
  if (h > 0) return '$h jam $m menit';
  return '$m menit';
}
