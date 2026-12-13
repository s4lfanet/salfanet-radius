import 'package:salfanet_shared_ui/salfanet_shared_ui.dart' show PremiumBackdrop, SemanticPair, SalfanetThemeContext, StatusChip, StatTone;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
import '../../core/location/tracking_controller.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/azure.dart';
import '../account/account_screen.dart';
import '../auth/auth_provider.dart';
import '../network/network_screen.dart';
import '../notifications/notification_bell.dart';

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

  void _openNetwork() => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NetworkScreen()));

  /// Grid 2 kolom dengan tinggi sama; tinggi mengikuti isi sehingga tidak overflow pada font besar.
  Widget _grid(List<Widget> items, {double aspect = 1.25, double minHeight = 0}) {
    final scale = MediaQuery.textScalerOf(context).scale(1);
    return LayoutBuilder(builder: (context, c) {
      final w = (c.maxWidth - Gap.md) / 2;
      final h = (w / aspect < minHeight ? minHeight : w / aspect) * (scale > 1 ? scale : 1);
      return Wrap(spacing: Gap.md, runSpacing: Gap.md, children: [for (final i in items) SizedBox(width: w, height: h, child: i)]);
    });
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    return PremiumBackdrop(child: RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(Gap.page),
        children: [
          WelcomeHeader(name: user?.name ?? '', subtitle: 'Portal Teknisi', trailing: Row(mainAxisSize: MainAxisSize.min, children: [
            const NotificationBell(),
            IconButton(tooltip: 'Keluar', constraints: const BoxConstraints(minWidth: 48, minHeight: 48), icon: const Icon(Icons.logout_rounded, color: Colors.white, size: 24), onPressed: () => AccountScreen.confirmLogout(context)),
          ])),
          const SizedBox(height: Gap.md),
          if (_error != null) Padding(padding: const EdgeInsets.only(bottom: Gap.md), child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error))),
          if (_loading) const Padding(padding: EdgeInsets.only(bottom: Gap.md), child: LinearProgressIndicator()),
          _AttendanceCard(data: _attendance, loading: _loading, onOpen: () => widget.onOpenTab(1)),
          const SizedBox(height: Gap.md),
          const _Title('Ringkasan'),
          _grid([
            StatCard(label: 'Tiket saya', value: '$_myOpen', icon: Icons.assignment_ind_outlined, onTap: () => widget.onOpenTab(2)),
            StatCard(label: 'Tiket belum diambil', value: '$_free', icon: Icons.inbox_outlined, tone: _free > 0 ? Tone.warning : Tone.neutral, onTap: () => widget.onOpenTab(2)),
            StatCard(label: 'Online', value: str(_stats['online'], '0'), icon: Icons.wifi_rounded, tone: Tone.success, onTap: _openNetwork),
            StatCard(label: 'Offline', value: str(_stats['offline'], '0'), icon: Icons.wifi_off_rounded, tone: Tone.danger, onTap: _openNetwork),
            StatCard(label: 'Terisolir', value: str(_stats['isolated'], '0'), icon: Icons.block_rounded, tone: Tone.warning),
            StatCard(label: 'Total pelanggan', value: str(_stats['total'], '0'), icon: Icons.people_alt_outlined, tone: Tone.accent, onTap: () => widget.onOpenTab(3)),
          ], aspect: 2.4, minHeight: 78),
          const SizedBox(height: Gap.md),
          const _Title('Aksi cepat'),
          _grid([
            QuickActionCard(icon: Icons.fingerprint, label: 'Absen', onTap: () => widget.onOpenTab(1)),
            QuickActionCard(icon: Icons.confirmation_number_outlined, label: 'Tiket', tone: Tone.accent, onTap: () => widget.onOpenTab(2)),
          ], aspect: 2.6),
        ],
      ),
    ));
  }
}

class _Title extends StatelessWidget {
  const _Title(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: Gap.md, left: 2),
        child: Text(text, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
      );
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

    final sem = context.semanticColors;
    // Each phase has its own state color and a word on the chip, so the state never rests on hue alone.
    final (String title, String sub, String chip, StatTone tone, SemanticPair pair, IconData icon) = switch (phase) {
      null => loading
          ? ('Memuat absensi', '', 'Memuat', StatTone.neutral, sem.neutral, Icons.schedule)
          : ('Absensi belum tersedia', 'Profil karyawan belum dibuat. Hubungi admin.', 'Belum ada profil', StatTone.neutral, sem.neutral, Icons.badge_outlined),
      'READY' => ('Belum absen masuk', '${shift['name'] ?? 'Shift'} · ${_hm(shift['start'])} - ${_hm(shift['end'])}', 'Belum absen', StatTone.warning, sem.warning, Icons.login),
      'IN' => onBreak
          ? ('Sedang istirahat', 'Masuk ${_hm(cur['checkInAt'])}', 'Istirahat', StatTone.warning, sem.warning, Icons.free_breakfast_outlined)
          : ('Sedang bertugas', 'Masuk ${_hm(cur['checkInAt'])}', 'Bertugas', StatTone.success, sem.success, Icons.work_outline),
      'DONE' => ('Absen hari ini selesai', 'Masuk ${_hm(cur['checkInAt'])} · Pulang ${_hm(cur['checkOutAt'])}', 'Selesai', StatTone.info, sem.info, Icons.check_circle_outline),
      _ => ('Tidak ada jadwal hari ini', 'Hubungi admin untuk mengatur shift.', 'Tanpa jadwal', StatTone.neutral, sem.neutral, Icons.event_busy),
    };

    final radius = BorderRadius.circular(16);
    return Material(
      color: pair.container,
      shape: RoundedRectangleBorder(borderRadius: radius, side: BorderSide(color: pair.fg.withValues(alpha: 0.3))),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.all(Gap.lg),
          child: Row(children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(color: pair.fg, borderRadius: BorderRadius.circular(14)),
              child: Icon(icon, color: pair.container, size: 26),
            ),
            const SizedBox(width: Gap.md),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                StatusChip(label: chip, tone: tone),
                const SizedBox(height: 6),
                Text(title, style: t.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, color: pair.onContainer)),
                if (sub.isNotEmpty) Text(sub, style: t.textTheme.bodySmall?.copyWith(color: pair.onContainer.withValues(alpha: 0.85))),
                if (phase == 'IN' && trackingEnabled)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Row(children: [
                      Icon(tracking.active ? Icons.my_location_rounded : Icons.location_disabled_rounded, size: 14, color: tracking.active ? sem.success.fg : sem.danger.fg),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(tracking.active ? 'Pelacakan lokasi aktif' : 'Pelacakan lokasi tidak aktif',
                            style: t.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600, color: pair.onContainer)),
                      ),
                    ]),
                  ),
              ]),
            ),
            Icon(Icons.chevron_right, color: pair.onContainer),
          ]),
        ),
      ),
    );
  }
}
