import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/detail.dart';
import '../../core/widgets/entity_tile.dart';
import '../../core/widgets/result_screen.dart';
import '../../core/widgets/state_views.dart';

/// One ONU as the OLT reports it: last polled values, the linked customer, and, for ZTE with
/// Telnet on, what the OLT says right now (profiles, VLANs, raw command output).
class OnuDetailScreen extends StatefulWidget {
  const OnuDetailScreen({super.key, required this.oltId, required this.onuId, required this.title});
  final Object oltId;
  final Object onuId;
  final String title;

  @override
  State<OnuDetailScreen> createState() => _OnuDetailScreenState();
}

class _OnuDetailScreenState extends State<OnuDetailScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic> _data = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ApiClient.instance.get('/api/olt/${widget.oltId}/onus/${widget.onuId}/detail');
      if (!mounted) return;
      setState(() => _data = res is Map ? res.cast<String, dynamic>() : {});
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  static String? _time(Map<String, dynamic>? m, String key) {
    final d = dateOf(m, key);
    return d == null ? null : formatDateTime(d.toLocal());
  }

  static String? _num(Object? v, String unit) {
    if (v == null) return null;
    final n = num.tryParse('$v');
    return n == null ? null : '$n $unit';
  }

  static String _statusLabel(String? s) => switch (s) {
        'online' => 'Online',
        'offline' => 'Offline',
        'los' => 'LOS (kabel putus / redaman tinggi)',
        'dying_gasp' || 'dyinggasp' => 'Dying gasp (listrik ONU mati)',
        'auth_failed' || 'unregistered' => 'Belum terdaftar',
        _ => s ?? '-',
      };

  static Tone _statusTone(String? s) => switch (s) {
        'online' => Tone.success,
        'offline' || 'los' => Tone.danger,
        'dying_gasp' || 'dyinggasp' => Tone.warning,
        _ => Tone.neutral,
      };

  /// Rx at the ONU: -8 to -25 dBm is normal for GPON, below -27 the link is close to dropping.
  static String? _rxNote(Object? v) {
    final n = num.tryParse('${v ?? ''}');
    if (n == null) return null;
    if (n < -27) return 'Sangat lemah';
    if (n < -25) return 'Lemah';
    if (n > -8) return 'Terlalu kuat';
    return 'Normal';
  }

  @override
  Widget build(BuildContext context) {
    final onu = _data['onu'] is Map ? (_data['onu'] as Map).cast<String, dynamic>() : <String, dynamic>{};
    final telnet = _data['telnet'] is Map ? (_data['telnet'] as Map).cast<String, dynamic>() : <String, dynamic>{};
    final live = _data['liveDetail'] is Map ? (_data['liveDetail'] as Map).cast<String, dynamic>() : <String, dynamic>{};
    final customer = mapOf(onu, 'customer');
    final odp = mapOf(customer, 'odpAssignment');
    final status = str(onu, 'status');
    final serial = str(onu, 'serialNumber');
    final mac = str(onu, 'macAddress');
    final rxNote = _rxNote(onu['rxPower']);
    final up = num.tryParse('${onu['bandwidthUp'] ?? ''}') ?? 0;
    final down = num.tryParse('${onu['bandwidthDown'] ?? ''}') ?? 0;

    final detail = mapOf(telnet, 'detail');
    final summary = mapOf(detail, 'summary') ?? {};
    final config = mapOf(telnet, 'config');
    final cfg = mapOf(config, 'summary') ?? {};
    final vlans = (cfg['serviceVlans'] is List ? cfg['serviceVlans'] as List : const []).join(', ');
    final tconts = (cfg['tcontProfiles'] is List ? cfg['tcontProfiles'] as List : const []).join(', ');
    final downs = (cfg['downstreamProfiles'] is List ? cfg['downstreamProfiles'] as List : const []).join(', ');
    final rawDetail = str(detail, 'raw');
    final rawConfig = str(config, 'raw');
    final rawOptical = str(mapOf(telnet, 'optical'), 'raw');
    final skipped = str(live, 'skipped');
    final vendor = str(live, 'vendor');

    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: DataStateView(
        loading: _loading,
        error: _error,
        isEmpty: !_loading && _error == null && onu.isEmpty,
        emptyIcon: Icons.router_outlined,
        emptyMessage: 'Data ONU tidak ditemukan',
        onRetry: _load,
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: EdgeInsets.fromLTRB(Gap.page, Gap.sm, Gap.page, listBottomPadding(context)),
            children: [
              DetailSection(
                title: 'Status',
                rows: [
                  InfoRow('Status', _statusLabel(status), trailing: StatusPill(label: status == 'online' ? 'Online' : _statusLabel(status).split(' ').first, tone: _statusTone(status))),
                  InfoRow('Rx (sinyal diterima)', _num(onu['rxPower'], 'dBm') == null ? null : '${_num(onu['rxPower'], 'dBm')}${rxNote == null ? '' : ' · $rxNote'}'),
                  InfoRow('Tx (sinyal dikirim)', _num(onu['txPower'], 'dBm')),
                  InfoRow('Jarak dari OLT', _num(onu['distance'], 'm')),
                  InfoRow('Terakhir terlihat', _time(onu, 'lastSeenAt')),
                  InfoRow('Terakhir offline', _time(onu, 'lastOfflineAt')),
                  InfoRow('Pertama terdeteksi', _time(onu, 'firstSeenAt')),
                ],
              ),
              DetailSection(
                title: 'Perangkat',
                rows: [
                  InfoRow('Posisi di OLT', '${onu['frame'] ?? 0}/${onu['slot'] ?? 0}/${onu['port'] ?? 0} · ONU ${onu['onuId'] ?? '-'}'),
                  InfoRow('Interface', str(telnet, 'interface'), copyable: true),
                  InfoRow(serial != null && serial == mac ? 'Serial / MAC' : 'Serial number', serial, copyable: true),
                  if (mac != null && mac != serial) InfoRow('MAC address', mac, copyable: true),
                  InfoRow('Tipe ONU', str(onu, 'onuType')),
                  InfoRow('Merek', str(summary, 'vendor')),
                  InfoRow('Nama', str(onu, 'name')),
                  InfoRow('Deskripsi', str(onu, 'description') ?? str(summary, 'description')),
                  if (up > 0) InfoRow('Bandwidth naik', '$up'),
                  if (down > 0) InfoRow('Bandwidth turun', '$down'),
                ],
              ),
              DetailSection(
                title: 'Pelanggan',
                rows: [
                  InfoRow('Nama', str(customer, 'name')),
                  InfoRow('Username', str(customer, 'username'), copyable: true),
                  InfoRow('ID pelanggan', str(customer, 'customerId'), copyable: true),
                  InfoRow('Telepon', str(customer, 'phone'), copyable: true),
                  InfoRow('Paket', str(mapOf(customer, 'profile'), 'name')),
                  InfoRow('Area', str(mapOf(customer, 'area'), 'name')),
                  InfoRow('ODP', str(mapOf(odp, 'odp'), 'name') == null ? null : '${str(mapOf(odp, 'odp'), 'name')} · port ${odp?['portNumber'] ?? '-'}'),
                ],
              ),
              if (customer == null)
                const Padding(
                  padding: EdgeInsets.only(top: Gap.sm),
                  child: Text('ONU ini belum dihubungkan ke pelanggan.', style: TextStyle(fontSize: 12.5)),
                ),
              if (skipped != null)
                Card(
                  margin: const EdgeInsets.only(top: Gap.lg),
                  child: Padding(
                    padding: const EdgeInsets.all(Gap.lg),
                    child: Text(
                      skipped == 'vendor'
                          ? 'Detail langsung dari OLT (profil, VLAN, output perintah) hanya tersedia untuk OLT ZTE. OLT ini ${vendor == null ? 'bukan ZTE' : vendor.toUpperCase()}, jadi data di atas dari polling terakhir.'
                          : 'Telnet OLT belum diaktifkan, jadi data di atas dari polling terakhir. Aktifkan Telnet di pengaturan OLT untuk melihat detail langsung.',
                      style: const TextStyle(fontSize: 12.5, height: 1.4),
                    ),
                  ),
                ),
              DetailSection(
                title: 'Konfigurasi di OLT',
                rows: [
                  InfoRow('Status admin', str(summary, 'adminState')),
                  InfoRow('Mode autentikasi', str(summary, 'authenticationMode')),
                  InfoRow('Line profile', str(summary, 'lineProfile')),
                  InfoRow('Service profile', str(summary, 'serviceProfile')),
                  InfoRow('Profil T-CONT', tconts.isEmpty ? null : tconts),
                  InfoRow('Profil downstream', downs.isEmpty ? null : downs),
                  InfoRow('VLAN layanan', vlans.isEmpty ? null : vlans),
                  InfoRow('Mode DBA', str(summary, 'dbaMode')),
                  InfoRow('Mode vport', str(summary, 'vportMode')),
                ],
              ),
              if (rawDetail != null && rawDetail.isNotEmpty) ScriptBlock(label: 'Output detail-info', text: rawDetail),
              if (rawConfig != null && rawConfig.isNotEmpty) ScriptBlock(label: 'Output running-config', text: rawConfig),
              if (rawOptical != null && rawOptical.isNotEmpty) ScriptBlock(label: 'Output daya optik', text: rawOptical),
            ],
          ),
        ),
      ),
    );
  }
}
