import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/crud/crud_list_screen.dart';
import '../../core/formatters.dart';
import '../../core/forms/field_spec.dart';
import '../../core/forms/form_screen.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/detail.dart';
import '../../core/widgets/entity_tile.dart';
import '../../core/guides/guides.dart';

final _api = ApiClient.instance;
Json _map(dynamic res) => res is Map ? res.cast<String, dynamic>() : <String, dynamic>{};
String _enc(Object? id) => Uri.encodeComponent('$id');

/// GenieACS: hanya Perangkat dan Pengaturan, sama dengan sidebar web admin.
class GenieacsScreen extends StatelessWidget {
  const GenieacsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    Widget link(IconData icon, String title, String subtitle, VoidCallback onTap) => Padding(
      padding: const EdgeInsets.only(bottom: Gap.sm),
      child: EntityTile(icon: icon, tone: Tone.accent, title: title, subtitle: subtitle, onTap: onTap),
    );
    return Scaffold(
      appBar: AppBar(title: const Text('GenieACS (TR-069)'), actions: const [GuideAction()]),
      body: ListView(
        padding: EdgeInsets.fromLTRB(Gap.page, Gap.sm, Gap.page, listBottomPadding(context)),
        children: [
          link(Icons.router_rounded, 'Perangkat', 'ONT/CPE: WiFi, WAN, reboot, reset', () => CrudListScreen.open(context, acsDevicesConfig())),
          link(Icons.settings_rounded, 'Pengaturan', 'Penyedia ACS, URL, dan kata sandi', () => SettingsFormScreen.open(context, acsConnectionSettings())),
        ],
      ),
    );
  }
}

SettingsFormScreen acsConnectionSettings() => SettingsFormScreen(
  title: 'Pengaturan GenieACS',
  load: () async {
    final res = _map(await _api.get('/api/settings/genieacs'));
    return {...(mapOf(res, 'settings') ?? res), 'password': null};
  },
  fields: (s) => [
    const FieldSpec(
      'provider',
      'Penyedia ACS',
      type: FieldType.select,
      required: true,
      initial: 'genieacs',
      options: [('genieacs', 'GenieACS asli'), ('native', 'Native ACS')],
    ),
    const FieldSpec(
      'host',
      'URL server',
      type: FieldType.url,
      required: true,
      hint: 'http://10.0.0.5:7557',
      helper: 'GenieACS asli: port NBI 7557. Native ACS: https://alamat-acs/nbi',
    ),
    const FieldSpec('username', 'Username'),
    FieldSpec(
      'password',
      'Password',
      type: FieldType.password,
      omitWhenEmpty: true,
      helper: s['hasPassword'] == true ? 'Tersimpan. Kosongkan jika tidak diganti.' : null,
    ),
    const FieldSpec('nbiSecurityAcknowledged', 'Saya paham NBI harus dibatasi firewall', type: FieldType.toggle),
  ],
  save: (v, _) => _api.post('/api/settings/genieacs', data: v),
  secondary: [
    FormAction('Tes', Icons.network_check_rounded, (v) async {
      final res = _map(await _api.post('/api/settings/genieacs/test', data: v));
      return res['success'] == true ? (res['message']?.toString() ?? 'Terhubung.') : 'Gagal: ${res['message'] ?? res['error'] ?? '-'}';
    }),
  ],
);

const _securityModes = [
  ('None', 'Terbuka (tanpa password)'),
  ('WPA-PSK', 'WPA-PSK'),
  ('WPA2-PSK', 'WPA2-PSK (disarankan)'),
  ('WPA-WPA2-PSK', 'WPA/WPA2 campuran'),
];

/// API mengirim status "Online" / "Offline" / "Unknown" (huruf besar di awal); APK dulu membandingkan
/// dengan "online" huruf kecil sehingga semua perangkat tampil Offline. Perbandingan tidak peka huruf.
bool acsIsOnline(Json d) => (str(d, 'status') ?? '').trim().toLowerCase() == 'online';

/// API mengirim daya sudah bersatuan ("-20.00 dBm") atau "-" bila belum terbaca.
String? acsPower(dynamic raw) {
  final text = '${raw ?? ''}'.trim();
  if (text.isEmpty || text == '-') return null;
  return text.toLowerCase().contains('dbm') ? text : '$text dBm';
}

CrudConfig acsDevicesConfig() {
  String id(Json d) => _enc(d['_id']);
  CrudAction task(String label, IconData icon, String path, {String? confirm, Json? body, ActionKind kind = ActionKind.neutral}) => CommonActions.confirmPost(
    label,
    icon,
    (d) => '/api/genieacs/devices/${id(d)}/$path',
    confirm: confirm,
    body: body == null ? null : (_) => body,
    kind: kind,
    long: true,
    reload: false,
  );
  return CrudConfig(
    title: 'Perangkat ACS',
    noun: 'Perangkat',
    icon: Icons.router_rounded,
    tone: Tone.accent,
    fetch: (_) => _api.get('/api/settings/genieacs/devices'),
    listKey: 'devices',
    idKey: '_id',
    filters: const [('all', 'Semua'), ('online', 'Online'), ('offline', 'Offline')],
    filterOf: (d) => acsIsOnline(d) ? 'online' : 'offline',
    initialFilter: 'all',
    searchHint: 'Cari SN, PPPoE, model',
    searchTextOf: (d) => '${d['serialNumber']} ${d['pppoeUsername']} ${d['model']} ${d['manufacturer']} ${d['macAddress']}',
    titleOf: (d) => str(d, 'pppoeUsername') ?? str(d, 'serialNumber') ?? str(d, '_id') ?? '-',
    subtitleOf: (d) => [str(d, 'manufacturer'), str(d, 'model'), str(d, 'serialNumber')].whereType<String>().join(' · '),
    metaOf: (d) => [if (acsPower(d['rxPower']) != null) 'Rx ${acsPower(d['rxPower'])}', str(d, 'pppoeIP'), str(d, 'ssid')].whereType<String>().join(' · '),
    toneOf: (d) => acsIsOnline(d) ? Tone.success : Tone.danger,
    statusOf: (d) => StatusPill(label: acsIsOnline(d) ? 'Online' : 'Offline', tone: acsIsOnline(d) ? Tone.success : Tone.danger),
    sectionsOf: (context, d) => [
      DetailSection(
        rows: [
          InfoRow('Device ID', str(d, '_id'), copyable: true),
          InfoRow('Serial number', str(d, 'serialNumber'), copyable: true),
          InfoRow('Pabrikan / model', [str(d, 'manufacturer'), str(d, 'model')].whereType<String>().join(' ')),
          InfoRow('Firmware', str(d, 'softwareVersion')),
          InfoRow('PPPoE', str(d, 'pppoeUsername'), copyable: true),
          InfoRow('IP PPPoE', str(d, 'pppoeIP'), copyable: true),
          InfoRow('IP TR-069', str(d, 'tr069IP')),
          InfoRow('Rx power', acsPower(d['rxPower'])),
          InfoRow('Mode PON', str(d, 'ponMode')),
          InfoRow('SSID', str(d, 'ssid')),
          InfoRow('User terhubung', str(d, 'userConnected')),
          InfoRow('MAC', str(d, 'macAddress'), copyable: true),
          InfoRow('Suhu', str(d, 'temp')),
          InfoRow('Uptime', str(d, 'uptime')),
          InfoRow('Inform terakhir', formatDateTimeOrNull(dateOf(d, 'lastInform'))),
        ],
      ),
    ],
    delete: (d) => _api.delete('/api/settings/genieacs/devices/${id(d)}'),
    deleteMessage: (_) => 'Perangkat dihapus dari GenieACS. Akan muncul lagi saat inform berikutnya.',
    itemActions: [
      CrudAction('Ubah WiFi', Icons.wifi_rounded, (ctx, d) async {
        // Daftar WLAN dibaca dari modem: nomor slot 5 GHz berbeda tiap merek.
        var wlans = <Json>[];
        try {
          final detail = mapOf(_map(await _api.get('/api/settings/genieacs/devices/${id(d)}/detail')), 'device') ?? {};
          wlans = [for (final w in (detail['wlanConfigs'] as List? ?? const [])) _map(w)];
        } on ApiException catch (_) {}
        final first = wlans.isEmpty ? <String, dynamic>{} : wlans.first;
        if (!ctx.mounted) return false;
        return openForm(
          ctx,
          title: 'WiFi ${d['pppoeUsername'] ?? ''}',
          submitLabel: 'Kirim ke perangkat',
          fields: [
            FieldSpec(
              'wlanIndex',
              'WLAN',
              type: FieldType.select,
              initial: '${first['index'] ?? 1}',
              options: wlans.isEmpty
                  ? const [('1', 'WLAN 1 (2.4 GHz)'), ('5', 'WLAN 5 (5 GHz)')]
                  : [for (final w in wlans) ('${w['index']}', 'WLAN ${w['index']} · ${w['ssid'] ?? '-'} (${w['band'] ?? '-'})')],
            ),
            const FieldSpec('ssid', 'Nama WiFi (SSID)', required: true),
            const FieldSpec('securityMode', 'Keamanan', type: FieldType.select, initial: 'keep', options: [('keep', 'Tidak diubah'), ..._securityModes]),
            const FieldSpec('password', 'Password WiFi', type: FieldType.password, helper: 'Minimal 8 karakter. Kosongkan jika tidak diganti.', omitWhenEmpty: true),
            const FieldSpec('enabled', 'WiFi aktif', type: FieldType.toggle, initial: true),
          ],
          initial: {'ssid': first['ssid'] ?? d['ssid'], 'enabled': first['enabled'] ?? true, 'securityMode': 'keep'},
          success: 'Perubahan WiFi dikirim ke perangkat.',
          onSubmit: (v) => _api.postLong('/api/genieacs/devices/${id(d)}/wifi', data: {
            ...v,
            'wlanIndex': int.tryParse('${v['wlanIndex']}') ?? 1,
            if (v['securityMode'] == 'keep') 'securityMode': null,
          }),
        );
      }, kind: ActionKind.primary),
      CommonActions.form(
        'Tambah WAN',
        Icons.add_link_rounded,
        fields: (_) => _wanFields(),
        submitLabel: 'Buat',
        success: 'WAN dibuat.',
        submit: (d, v) => _api.putLong('/api/genieacs/devices/${id(d)}/wan', data: v),
      ),
      CommonActions.form(
        'Ubah WAN',
        Icons.settings_ethernet_rounded,
        fields: (_) => [
          const FieldSpec('connectionPath', 'Path koneksi', required: true, hint: 'InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1'),
          ..._wanFields(edit: true),
        ],
        submitLabel: 'Simpan',
        success: 'WAN diperbarui.',
        submit: (d, v) => _api.postLong('/api/genieacs/devices/${id(d)}/wan', data: v),
      ),
      CommonActions.form(
        'Hapus WAN',
        Icons.link_off_rounded,
        fields: (_) => const [FieldSpec('connectionPath', 'Path koneksi', required: true)],
        submitLabel: 'Hapus',
        kind: ActionKind.danger,
        success: 'WAN dihapus.',
        submit: (d, v) => _api.delete('/api/genieacs/devices/${id(d)}/wan', data: v),
      ),
      task('Connection request', Icons.bolt_rounded, 'connection-request'),
      task('Refresh parameter', Icons.refresh_rounded, 'refresh', body: const {'objectName': 'InternetGatewayDevice'}),
      task('Reboot', Icons.restart_alt_rounded, 'reboot', confirm: 'Perangkat pelanggan restart (±2 menit tanpa internet).', kind: ActionKind.warning),
      task(
        'Factory reset',
        Icons.settings_backup_restore_rounded,
        'factory-reset',
        confirm: 'Semua pengaturan perangkat (WiFi, WAN) kembali ke pabrik. Pelanggan offline sampai dikonfigurasi ulang.',
        kind: ActionKind.danger,
      ),
      CommonActions.showResult('Traffic', Icons.show_chart_rounded, (d) => '/api/genieacs/devices/${id(d)}/traffic', method: 'GET'),
      CrudAction('Tugas perangkat', Icons.pending_actions_rounded, (ctx, d) async {
        await CrudListScreen.open(ctx, acsTasksConfig(deviceId: '${d['_id']}'));
        return false;
      }),
      CommonActions.form(
        'Kirim tugas',
        Icons.send_rounded,
        fields: (_) => const [
          FieldSpec(
            'taskName',
            'Tugas',
            type: FieldType.select,
            required: true,
            initial: 'refreshObject',
            options: [('refreshObject', 'Refresh object'), ('reboot', 'Reboot'), ('factoryReset', 'Factory reset'), ('getParameterValues', 'Ambil parameter')],
          ),
        ],
        submitLabel: 'Kirim',
        success: 'Tugas dikirim.',
        submit: (d, v) => _api.post('/api/settings/genieacs/tasks', data: {'deviceId': d['_id'], ...v}),
      ),
      CommonActions.form(
        'Set parameter',
        Icons.edit_note_rounded,
        fields: (_) => const [
          FieldSpec('path', 'Path parameter', required: true, hint: 'InternetGatewayDevice.ManagementServer.PeriodicInformInterval'),
          FieldSpec('value', 'Nilai', required: true),
          FieldSpec(
            'type',
            'Tipe',
            type: FieldType.select,
            initial: 'xsd:string',
            options: [('xsd:string', 'string'), ('xsd:boolean', 'boolean'), ('xsd:int', 'int'), ('xsd:unsignedInt', 'unsignedInt')],
          ),
        ],
        submitLabel: 'Kirim',
        success: 'Parameter dikirim.',
        submit: (d, v) => _api.postLong(
          '/api/genieacs/devices/${id(d)}/parameters',
          data: {
            'updates': [
              {'path': v['path'], 'value': v['value'], 'type': v['type']},
            ],
          },
        ),
      ),
      CommonActions.form(
        'Firmware / file',
        Icons.system_update_alt_rounded,
        fields: (_) => const [
          FieldSpec('fileName', 'Nama file di GenieACS', required: true),
          FieldSpec(
            'fileType',
            'Jenis',
            type: FieldType.select,
            initial: '1 Firmware Upgrade Image',
            options: [('1 Firmware Upgrade Image', 'Firmware'), ('3 Vendor Configuration File', 'File konfigurasi')],
          ),
          FieldSpec('targetFileName', 'Nama file tujuan'),
        ],
        submitLabel: 'Kirim',
        success: 'Download dijadwalkan ke perangkat.',
        submit: (d, v) => _api.postLong('/api/genieacs/devices/${id(d)}/download', data: v),
      ),
    ],
  );
}

List<FieldSpec> _wanFields({bool edit = false}) => [
  const FieldSpec('connectionType', 'Jenis', type: FieldType.select, initial: 'PPPoE', options: [('PPPoE', 'PPPoE'), ('IP', 'IP (DHCP)')]),
  if (!edit) const FieldSpec('name', 'Nama koneksi'),
  FieldSpec('username', 'Username PPPoE', visibleIf: (v) => v['connectionType'] != 'IP'),
  FieldSpec('password', 'Password PPPoE', type: FieldType.password, visibleIf: (v) => v['connectionType'] != 'IP', omitWhenEmpty: true),
  const FieldSpec('vlanId', 'VLAN ID', type: FieldType.integer),
  const FieldSpec('vlanPriority', 'Prioritas VLAN', type: FieldType.integer, initial: 0),
  const FieldSpec(
    'serviceList',
    'Service',
    type: FieldType.select,
    initial: 'INTERNET',
    options: [('INTERNET', 'INTERNET'), ('TR069', 'TR069'), ('VOIP', 'VOIP'), ('IPTV', 'IPTV'), ('INTERNET_TR069', 'INTERNET,TR069'), ('OTHER', 'OTHER')],
  ),
  if (!edit) const FieldSpec('wanDeviceIndex', 'WANDevice', type: FieldType.integer, initial: 1),
  if (!edit) const FieldSpec('wanConnectionDeviceIndex', 'WANConnectionDevice', type: FieldType.integer, initial: 1),
  const FieldSpec('enable', 'Aktif', type: FieldType.toggle, initial: true),
  const FieldSpec('natEnabled', 'NAT', type: FieldType.toggle, initial: true),
];

CrudConfig acsTasksConfig({String? deviceId}) => CrudConfig(
  title: deviceId == null ? 'Tugas ACS' : 'Tugas perangkat',
  noun: 'Tugas',
  icon: Icons.pending_actions_rounded,
  fetch: (_) => deviceId == null ? _api.get('/api/genieacs/tasks') : _api.get('/api/genieacs/devices/${_enc(deviceId)}/tasks'),
  idKey: '_id',
  titleOf: (t) => str(t, 'name') ?? '-',
  subtitleOf: (t) => str(t, 'device'),
  metaOf: (t) => [formatDateTimeOrNull(dateOf(t, 'timestamp')), if (t['fault'] != null) 'fault'].whereType<String>().join(' · '),
  toneOf: (t) => t['fault'] != null ? Tone.danger : Tone.warning,
  delete: (t) => _api.delete('/api/genieacs/tasks/${_enc(t['_id'])}'),
  itemActions: [CommonActions.confirmPost('Ulangi', Icons.replay_rounded, (t) => '/api/genieacs/tasks/${_enc(t['_id'])}/retry')],
);
