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
                    return CardTile(
                      title: Text(str(d['pppoeUsername'], str(d['serialNumber'])), style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text('${str(d['model'])} · SSID ${str(d['ssid'])}\nRX ${str(d['rxPower'])} dBm · ${str(d['userConnected'], '0')} perangkat'),
                      isThreeLine: true,
                      trailing: Pill(online ? 'Online' : 'Offline', color: online ? Colors.green : Colors.red),
                      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => DeviceScreen(deviceId: str(d['_id'], '')))),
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
    Widget row(String k, dynamic v) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(width: 130, child: Text(k, style: Theme.of(context).textTheme.bodySmall)),
            Expanded(child: Text(str(v))),
          ]),
        );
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
                    Wrap(spacing: Gap.sm, children: [FilledButton.icon(onPressed: _reboot, icon: const Icon(Icons.restart_alt), label: const Text('Reboot'))]),
                    const SizedBox(height: Gap.md),
                    Card(child: Padding(padding: const EdgeInsets.all(Gap.md), child: Column(children: [
                    row('Status', d['status']),
                    row('Username PPPoE', d['pppoeUsername']),
                    row('Serial', d['serialNumber']),
                    row('Model', '${str(d['manufacturer'])} ${str(d['model'])}'),
                    row('IP PPPoE', d['pppoeIP']),
                    row('IP TR-069', d['tr069IP']),
                    row('RX / TX', '${str(d['rxPower'])} / ${str(d['txPower'])} dBm'),
                    row('Uptime', d['uptime']),
                    row('Firmware', d['softwareVersion']),
                    row('Perangkat tersambung', d['totalConnected']),
                    ]))),
                    const SizedBox(height: Gap.md),
                    Padding(padding: const EdgeInsets.only(bottom: Gap.sm), child: Text('Wi-Fi', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800))),
                    for (final w in maps(d['wlanConfigs']))
                      CardTile(
                        spaced: true,
                        title: Text(str(w['ssid'])),
                        subtitle: Text('Indeks ${str(w['index'] ?? w['wifiIndex'], '1')}'),
                        trailing: TextButton(onPressed: () => _wifi(w), child: const Text('Ubah')),
                      ),
                  ]),
                ),
        ),
      ),
    );
  }
}
