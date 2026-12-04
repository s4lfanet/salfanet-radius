import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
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
      ]);
      final mon = results[0];
      final tickets = maps(results[1] is Map ? (results[1] as Map)['tickets'] : null);
      if (!mounted) return;
      _loadedAt = DateTime.now();
      final me = context.read<AuthProvider>().user;
      bool open(Map<String, dynamic> t) => t['status'] != 'RESOLVED' && t['status'] != 'CLOSED';
      setState(() {
        _stats = mon is Map && mon['stats'] is Map ? Map<String, dynamic>.from(mon['stats'] as Map) : const {};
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
