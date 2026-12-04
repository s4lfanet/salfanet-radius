import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
import '../../core/location/tracking_controller.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../auth/auth_provider.dart';
import '../network/network_screen.dart';

/// Beranda: network counts and the tickets waiting for this technician, with shortcuts.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.onOpenTab, this.selectedTab});
  final void Function(int index) onOpenTab;

  /// The shell's current tab: Beranda reloads when it is opened again.
  final ValueListenable<int>? selectedTab;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Map<String, dynamic> _stats = const {};
  Map<String, dynamic>? _attendance;
  int _myOpen = 0;
  int _free = 0;
  String? _error;
  bool _loading = true;

  DateTime? _loadedAt;

  @override
  void initState() {
    super.initState();
    widget.selectedTab?.addListener(_onTab);
    _load();
  }

  @override
  void dispose() {
    widget.selectedTab?.removeListener(_onTab);
    super.dispose();
  }

  void _onTab() {
    if (widget.selectedTab?.value != 0) return;
    if (_loadedAt != null && DateTime.now().difference(_loadedAt!) < const Duration(seconds: 30)) return;
    _load();
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([
        ApiClient.instance.get('/api/technician/monitor'),
        ApiClient.instance.get('/api/technician/tickets'),
        // No employee profile (404) is not an error for the dashboard: the card says so.
        ApiClient.instance.get('/api/attendance/me').then<dynamic>((r) => r, onError: (_) => null),
      ]);
      final mon = results[0];
      final tickets = maps(results[1] is Map ? (results[1] as Map)['tickets'] : null);
      if (!mounted) return;
      _loadedAt = DateTime.now();
      final me = context.read<AuthProvider>().user;
      bool open(Map<String, dynamic> t) => t['status'] != 'RESOLVED' && t['status'] != 'CLOSED';
      setState(() {
        _stats = mon is Map && mon['stats'] is Map ? Map<String, dynamic>.from(mon['stats'] as Map) : const {};
        _attendance = results[2] is Map ? Map<String, dynamic>.from(results[2] as Map) : null;
        _myOpen = tickets.where((t) => open(t) && t['assignedToId'] != null && (me == null || '${t['assignedToId']}' == me.id)).length;
        _free = tickets.where((t) => open(t) && t['assignedToId'] == null).length;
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

  Widget _card(String label, String value, {Color? color, VoidCallback? onTap}) => Expanded(
        child: Card(
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(12),
            child: Padding(
              padding: const EdgeInsets.all(Gap.md),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(value, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800, color: color)),
                Text(label, style: Theme.of(context).textTheme.bodySmall),
              ]),
            ),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(Gap.page),
        children: [
          Text('Halo, ${user?.name ?? ''}', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: Gap.md),
          if (_error != null) Padding(padding: const EdgeInsets.only(bottom: Gap.md), child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error))),
          if (_loading) const LinearProgressIndicator(),
          _AttendanceCard(data: _attendance, loading: _loading, onOpen: () => widget.onOpenTab(1)),
          const SizedBox(height: Gap.sm),
          Row(children: [
            _card('Tiket saya', '$_myOpen', onTap: () => widget.onOpenTab(2)),
            _card('Tiket belum diambil', '$_free', color: _free > 0 ? Colors.orange : null, onTap: () => widget.onOpenTab(2)),
          ]),
          Row(children: [
            _card('Online', str(_stats['online'], '0'), color: Colors.green, onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NetworkScreen()))),
            _card('Offline', str(_stats['offline'], '0'), color: Colors.red, onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NetworkScreen()))),
          ]),
          Row(children: [
            _card('Terisolir', str(_stats['isolated'], '0'), color: Colors.orange),
            _card('Total pelanggan', str(_stats['total'], '0')),
          ]),
          const SizedBox(height: Gap.md),
          FilledButton.icon(onPressed: () => widget.onOpenTab(1), icon: const Icon(Icons.fingerprint), label: const Text('Absen'), style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48))),
        ],
      ),
    );
  }
}

String _hm(dynamic iso) {
  final d = DateTime.tryParse('${iso ?? ''}')?.toLocal();
  if (d == null) return '-';
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(d.hour)}:${two(d.minute)}';
}

/// Today's attendance at a glance, from /api/attendance/me, with the tracking state.
class _AttendanceCard extends StatelessWidget {
  const _AttendanceCard({required this.data, required this.loading, required this.onOpen});
  final Map<String, dynamic>? data;
  final bool loading;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final tracking = context.watch<TrackingController>();
    final d = data;
    final phase = d == null ? null : '${d['phase']}';
    final cur = d?['current'] is Map ? d!['current'] as Map : const {};
    final shift = d?['shift'] is Map ? d!['shift'] as Map : const {};
    final onBreak = d?['onBreak'] == true;
    final trackingEnabled = (d?['employee'] as Map?)?['trackingEnabled'] == true;

    final (String title, String sub, Color color, IconData icon) = switch (phase) {
      null => loading
          ? ('Memuat absensi', '', t.colorScheme.outline, Icons.schedule)
          : ('Absensi belum tersedia', 'Profil karyawan belum dibuat. Hubungi admin.', t.colorScheme.outline, Icons.badge_outlined),
      'READY' => ('Belum absen masuk', '${shift['name'] ?? 'Shift'} · ${_hm(shift['start'])} - ${_hm(shift['end'])}', Colors.orange, Icons.login),
      'IN' => (onBreak ? 'Sedang istirahat' : 'Sedang bertugas', 'Masuk ${_hm(cur['checkInAt'])}', onBreak ? Colors.orange : Colors.green, onBreak ? Icons.free_breakfast_outlined : Icons.work_outline),
      'DONE' => ('Absen hari ini selesai', 'Masuk ${_hm(cur['checkInAt'])} · Pulang ${_hm(cur['checkOutAt'])}', t.colorScheme.primary, Icons.check_circle_outline),
      _ => ('Tidak ada jadwal hari ini', 'Hubungi admin untuk mengatur shift.', t.colorScheme.outline, Icons.event_busy),
    };

    return Card(
      child: InkWell(
        onTap: onOpen,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(Gap.md),
          child: Row(children: [
            CircleAvatar(backgroundColor: color.withValues(alpha: 0.15), child: Icon(icon, color: color)),
            const SizedBox(width: Gap.md),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: t.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                if (sub.isNotEmpty) Text(sub, style: t.textTheme.bodySmall),
                if (phase == 'IN' && trackingEnabled)
                  Text(tracking.active ? 'Pelacakan lokasi aktif' : 'Pelacakan lokasi tidak aktif',
                      style: t.textTheme.bodySmall?.copyWith(color: tracking.active ? Colors.green : t.colorScheme.error)),
              ]),
            ),
            const Icon(Icons.chevron_right),
          ]),
        ),
      ),
    );
  }
}
