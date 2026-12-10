import 'package:flutter/material.dart';

import '../../core/widgets/azure.dart';
import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/state_views.dart';
import '../customers/customers_screen.dart';
import 'incidents_screen.dart';

/// Who is online, offline, or isolated right now, with the router counts on top.
class NetworkScreen extends StatelessWidget {
  const NetworkScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 4,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Jaringan'),
          bottom: const TabBar(isScrollable: true, tabAlignment: TabAlignment.start, tabs: [Tab(text: 'Gangguan'), Tab(text: 'Online'), Tab(text: 'Offline'), Tab(text: 'Terisolir')]),
        ),
        body: const SafeArea(child: TabBarView(children: [IncidentsTab(), _OnlineTab(), _OfflineTab(), _IsolatedTab()])),
      ),
    );
  }
}

/// Loads one endpoint and shows its rows; shared by the three tabs.
abstract class _ListTabState<T extends StatefulWidget> extends State<T> {
  List<Map<String, dynamic>> rows = const [];
  Map<String, dynamic> extra = const {};
  String? error;
  bool loading = true;

  String get path;
  Map<String, dynamic>? get query => null;
  List<Map<String, dynamic>> parse(dynamic res);

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final res = await ApiClient.instance.get(path, query: query);
      if (!mounted) return;
      setState(() {
        rows = parse(res);
        extra = res is Map ? Map<String, dynamic>.from(res) : const {};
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

  Widget header() => const SizedBox.shrink();

  /// Rows after any client-side filter; tabs override this.
  List<Map<String, dynamic>> get visible => rows;
  Widget tile(Map<String, dynamic> r, int index);
  String get emptyText;

  @override
  Widget build(BuildContext context) {
    return DataStateView(
      loading: loading,
      error: error,
      isEmpty: rows.isEmpty,
      emptyIcon: Icons.wifi_tethering,
      emptyMessage: emptyText,
      onRetry: load,
      child: RefreshIndicator(
        onRefresh: load,
        child: ListView.separated(
          padding: const EdgeInsets.all(Gap.page),
          itemCount: visible.length + 1,
          separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
          itemBuilder: (context, i) => i == 0 ? Padding(padding: const EdgeInsets.only(bottom: Gap.sm), child: header()) : tile(visible[i - 1], i - 1),
        ),
      ),
    );
  }
}

class _OnlineTab extends StatefulWidget {
  const _OnlineTab();
  @override
  State<_OnlineTab> createState() => _OnlineTabState();
}

class _OnlineTabState extends _ListTabState<_OnlineTab> {
  String _router = '';
  String _source = '';
  String _search = '';

  List<String> _distinct(String key) => ({for (final r in rows) str(r[key], '')}..remove('')).toList()..sort();

  @override
  List<Map<String, dynamic>> get visible {
    final q = _search.trim().toLowerCase();
    return rows.where((r) {
      if (_router.isNotEmpty && str(r['routerName'], '') != _router) return false;
      if (_source.isNotEmpty && str(r['source'], '') != _source) return false;
      if (q.isEmpty) return true;
      return [r['customerName'], r['username'], r['framedIp']].any((v) => '${v ?? ''}'.toLowerCase().contains(q));
    }).toList();
  }

  Widget _chips(String all, List<String> values, String current, void Function(String) set) {
    if (values.length < 2) return const SizedBox.shrink();
    return SizedBox(
      height: 40,
      child: ListView(scrollDirection: Axis.horizontal, children: [
        for (final v in ['', ...values])
          Padding(
            padding: const EdgeInsets.only(right: Gap.sm),
            child: ChoiceChip(label: Text(v.isEmpty ? all : v), selected: current == v, onSelected: (_) => setState(() => set(v))),
          ),
      ]),
    );
  }
  @override
  String get path => '/api/technician/monitor';
  @override
  List<Map<String, dynamic>> parse(dynamic res) => maps(res is Map ? res['sessions'] : null);
  @override
  String get emptyText => 'Tidak ada pelanggan online.';

  Widget _stats() {
    final s = (extra['stats'] as Map?) ?? const {};
    return Wrap(spacing: Gap.sm, runSpacing: Gap.sm, children: [
      Pill('Online ${str(s['online'], '0')}', color: Colors.green),
      Pill('Offline ${str(s['offline'], '0')}', color: Colors.red),
      Pill('Tidak diketahui ${str(s['unknown'], '0')}', color: Colors.grey),
      Pill('Terisolir ${str(s['isolated'], '0')}', color: Colors.orange),
      Pill('Total ${str(s['total'], '0')}'),
    ]);
  }

  @override
  Widget header() => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _stats(),
        const SizedBox(height: Gap.md),
        TextField(
          onChanged: (v) => setState(() => _search = v),
          decoration: const InputDecoration(hintText: 'Cari nama, username, atau IP', prefixIcon: Icon(Icons.search_rounded)),
        ),
        const SizedBox(height: Gap.sm),
        _chips('Semua router', _distinct('routerName'), _router, (v) => _router = v),
        _chips('Semua sumber', _distinct('source'), _source, (v) => _source = v),
        if (visible.isEmpty && rows.isNotEmpty)
          Padding(padding: const EdgeInsets.only(top: Gap.lg), child: Center(child: Text('Tidak ada yang cocok dengan filter.', style: TextStyle(color: context.colors.onSurfaceVariant)))),
      ]);

  @override
  Widget tile(Map<String, dynamic> r, int index) => CardTile(
        leading: RoleIconTile(icon: Icons.wifi_rounded, color: context.tone(Tone.success), size: 40),
        title: Text('${index + 1}. ${str(r['customerName'], str(r['username']))}', style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text('${str(r['username'])} · ${str(r['framedIp'])}\n${str(r['profileName'])} · ${str(r['routerName'])}'),
        isThreeLine: true,
        trailing: Text(str(r['uptime']), style: Theme.of(context).textTheme.bodySmall),
      );
}

class _OfflineTab extends StatefulWidget {
  const _OfflineTab();
  @override
  State<_OfflineTab> createState() => _OfflineTabState();
}

class _OfflineTabState extends _ListTabState<_OfflineTab> {
  @override
  String get path => '/api/technician/offline';
  @override
  Map<String, dynamic>? get query => {'limit': 100};
  @override
  List<Map<String, dynamic>> parse(dynamic res) => maps(res is Map ? res['users'] : null);
  @override
  String get emptyText => 'Tidak ada pelanggan offline.';

  @override
  Widget header() {
    final s = (extra['summary'] as Map?) ?? const {};
    return Wrap(spacing: Gap.sm, children: [
      Pill('Offline ${str(s['offline'], '0')}', color: Colors.red),
      Pill('Tidak diketahui ${str(s['unknown'], '0')}', color: Colors.grey),
    ]);
  }

  @override
  Widget tile(Map<String, dynamic> r, int index) => CustomerTile(r, index: index);
}

class _IsolatedTab extends StatefulWidget {
  const _IsolatedTab();
  @override
  State<_IsolatedTab> createState() => _IsolatedTabState();
}

class _IsolatedTabState extends _ListTabState<_IsolatedTab> {
  @override
  String get path => '/api/technician/isolated';
  @override
  List<Map<String, dynamic>> parse(dynamic res) => maps(res is Map ? res['data'] : null);
  @override
  String get emptyText => 'Tidak ada pelanggan terisolir.';

  @override
  Widget header() {
    final s = (extra['stats'] as Map?) ?? const {};
    return Wrap(spacing: Gap.sm, children: [
      Pill('Terisolir ${str(s['totalIsolated'], '0')}', color: Colors.orange),
      Pill('Tunggakan ${rupiah(num.tryParse('${s['totalUnpaidAmount']}') ?? 0)}', color: Colors.red),
    ]);
  }

  @override
  Widget tile(Map<String, dynamic> r, int index) {
    final customer = r['customer'];
    return CardTile(
      leading: RoleIconTile(icon: Icons.block_rounded, color: context.tone(Tone.warning), size: 40),
      title: Text('${index + 1}. ${str(r['name'], str(r['username']))}', style: const TextStyle(fontWeight: FontWeight.w700)),
      subtitle: Text('${str(r['username'])} · ${str(r['profileName'])}\n${str(r['unpaidInvoicesCount'], '0')} tagihan · ${rupiah(num.tryParse('${r['totalUnpaid']}') ?? 0)}'),
      isThreeLine: true,
      trailing: Pill(str(r['connection']) == 'online' ? 'Online' : 'Offline', color: str(r['connection']) == 'online' ? Colors.green : Colors.red),
      onTap: customer is Map
          ? () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => CustomerDetailScreen(customer: Map<String, dynamic>.from(customer))))
          : null,
    );
  }
}
