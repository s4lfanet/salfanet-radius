import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart' show CustomerFilterButton, CustomerFilterValue, FilterOption, showCustomerFilterSheet;

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/azure.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/state_views.dart';
import 'customer_map_screen.dart';

const _statusLabel = {
  'active': 'Aktif',
  'isolated': 'Terisolir',
  'suspended': 'Ditangguhkan',
  'stopped': 'Berhenti',
};

Color _payColor(String s) => s == 'overdue' ? Colors.red : (s == 'unpaid' ? Colors.orange : Colors.green);
String _payLabel(String s) => s == 'overdue' ? 'Menunggak' : (s == 'unpaid' ? 'Belum bayar' : 'Lunas');

/// All customers, searchable, with a status filter.
class CustomersScreen extends StatefulWidget {
  const CustomersScreen({super.key});

  @override
  State<CustomersScreen> createState() => _CustomersScreenState();
}

class _CustomersScreenState extends State<CustomersScreen> {
  final _search = TextEditingController();
  List<Map<String, dynamic>> _rows = [];
  String? _error;
  bool _loading = true;
  bool _more = false;
  int _page = 1;
  int _pages = 1;
  String _status = '';

  /// Teknisi: area, router/NAS, dan status bayar. Rentang jatuh tempo dan kolektor tidak tersedia.
  CustomerFilterValue _extra = CustomerFilterValue.empty;
  List<FilterOption> _areas = const [];
  List<FilterOption> _routers = const [];

  @override
  void initState() {
    super.initState();
    _load(reset: true);
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load({bool reset = false}) async {
    if (reset) {
      _page = 1;
      setState(() => _loading = true);
    }
    try {
      final res = await ApiClient.instance.get('/api/technician/customers', query: {
        'page': _page,
        'limit': 30,
        if (_status.isNotEmpty) 'status': _status,
        ..._extra.toQuery(),
        if (_search.text.trim().isNotEmpty) 'search': _search.text.trim(),
      });
      final list = maps(res is Map ? res['users'] : null);
      final filters = res is Map ? res['filters'] : null;
      if (filters is Map) {
        List<FilterOption> pick(dynamic v) => [
              for (final o in v is List ? v : const [])
                if (o is Map && o['id'] != null) FilterOption('${o['id']}', '${o['name'] ?? o['id']}'),
            ];
        _areas = pick(filters['areas']);
        _routers = pick(filters['routers']);
      }
      if (!mounted) return;
      setState(() {
        _rows = reset ? list : [..._rows, ...list];
        _pages = (res is Map ? int.tryParse('${res['pages']}') : null) ?? 1;
        _error = null;
        _loading = false;
        _more = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
        _more = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(Gap.page, Gap.page, Gap.page, Gap.sm),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(child: Text('Pelanggan', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800))),
                  OutlinedButton.icon(
                    onPressed: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => CustomerMapScreen(query: {
                          if (_status.isNotEmpty) 'status': _status,
                          ..._extra.toQuery(),
                          if (_search.text.trim().isNotEmpty) 'search': _search.text.trim(),
                        }),
                      ),
                    ),
                    icon: const Icon(Icons.map_outlined, size: 18),
                    label: const Text('Peta'),
                  ),
                ],
              ),
              const SizedBox(height: Gap.sm),
              TextField(
                controller: _search,
                textInputAction: TextInputAction.search,
                decoration: const InputDecoration(hintText: 'Cari nama, username, HP, alamat', prefixIcon: Icon(Icons.search)),
                onSubmitted: (_) => _load(reset: true),
              ),
              const SizedBox(height: Gap.sm),
              Row(
                children: [
                  CustomerFilterButton(
                    count: _extra.activeCount,
                    onPressed: () async {
                      final v = await showCustomerFilterSheet(
                        context,
                        value: _extra,
                        areas: _areas,
                        routers: _routers,
                        showDueRange: false,
                      );
                      if (v != null && mounted) {
                        setState(() => _extra = v);
                        _load(reset: true);
                      }
                    },
                  ),
                  if (!_extra.isEmpty)
                    TextButton(
                      onPressed: () {
                        setState(() => _extra = CustomerFilterValue.empty);
                        _load(reset: true);
                      },
                      child: const Text('Hapus filter'),
                    ),
                ],
              ),
              const SizedBox(height: Gap.sm),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final e in {'': 'Semua', ..._statusLabel}.entries)
                      Padding(
                        padding: const EdgeInsets.only(right: Gap.sm),
                        child: ChoiceChip(
                          label: Text(e.value),
                          selected: _status == e.key,
                          onSelected: (_) {
                            _status = e.key;
                            _load(reset: true);
                          },
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: DataStateView(
            loading: _loading,
            error: _error,
            isEmpty: _rows.isEmpty,
            emptyIcon: Icons.people_outline,
            emptyMessage: 'Pelanggan tidak ditemukan.',
            onRetry: () => _load(reset: true),
            child: RefreshIndicator(
              onRefresh: () => _load(reset: true),
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: Gap.page),
                itemCount: _rows.length + (_page < _pages ? 1 : 0),
                separatorBuilder: (_, __) => const SizedBox(height: Gap.sm),
                itemBuilder: (context, i) {
                  if (i == _rows.length) {
                    return Padding(
                      padding: const EdgeInsets.all(Gap.md),
                      child: Center(
                        child: _more
                            ? const CircularProgressIndicator()
                            : OutlinedButton(
                                onPressed: () {
                                  setState(() {
                                    _more = true;
                                    _page++;
                                  });
                                  _load();
                                },
                                child: const Text('Muat lagi'),
                              ),
                      ),
                    );
                  }
                  return CustomerTile(_rows[i], index: i);
                },
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// One customer row; opens the detail page.
class CustomerTile extends StatelessWidget {
  const CustomerTile(this.c, {super.key, this.index});
  final Map<String, dynamic> c;

  /// Nomor urut di daftar (mulai 0); null bila tile dipakai di luar daftar.
  final int? index;

  @override
  Widget build(BuildContext context) {
    final pay = str(c['paymentStatus'], '');
    final name = str(c['name'], str(c['username']));
    final position = index;
    final status = str(c['status'], '');
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => CustomerDetailScreen(customer: c))),
        child: Padding(
          padding: const EdgeInsets.all(Gap.md),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            CircleAvatar(
              radius: 22,
              backgroundColor: context.tone(Tone.primary).withValues(alpha: 0.12),
              child: Text(name.isEmpty ? '?' : name.substring(0, 1).toUpperCase(), style: TextStyle(fontWeight: FontWeight.w800, color: context.tone(Tone.primary))),
            ),
            const SizedBox(width: Gap.md),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(position == null ? name : '${position + 1}. $name', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                const SizedBox(height: 2),
                Text('${str(c['username'])} · ${str((c['profile'] as Map?)?['name'])}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
                Text(str(c['address']), maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.colors.onSurfaceVariant)),
              ]),
            ),
            const SizedBox(width: Gap.sm),
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
              StatusBadge(status, label: _statusLabel[status] ?? str(c['status'])),
              if (pay.isNotEmpty) ...[const SizedBox(height: 4), Pill(_payLabel(pay), color: _payColor(pay))],
            ]),
          ]),
        ),
      ),
    );
  }
}

class CustomerDetailScreen extends StatefulWidget {
  const CustomerDetailScreen({super.key, required this.customer});
  final Map<String, dynamic> customer;

  @override
  State<CustomerDetailScreen> createState() => _CustomerDetailScreenState();
}

class _CustomerDetailScreenState extends State<CustomerDetailScreen> {
  late Map<String, dynamic> _c = Map<String, dynamic>.from(widget.customer);

  double? get _lat => double.tryParse('${_c['latitude']}');
  double? get _lng => double.tryParse('${_c['longitude']}');
  bool get _hasPoint => _lat != null && _lng != null && !(_lat == 0 && _lng == 0);

  @override
  Widget build(BuildContext context) {
    final phone = str(_c['phone'], '');
    final profile = _c['profile'] as Map?;
    final exp = DateTime.tryParse('${_c['expiredAt']}');
    return Scaffold(
      appBar: AppBar(title: Text(str(_c['name'], str(_c['username'])))),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(Gap.page),
          children: [
            Row(children: [
              Expanded(child: _ContactAction(icon: Icons.call_rounded, label: 'Telepon', enabled: phone.isNotEmpty, onTap: () => openLink(context, Uri(scheme: 'tel', path: phone)))),
              const SizedBox(width: Gap.sm),
              Expanded(child: _ContactAction(icon: Icons.chat_rounded, label: 'WhatsApp', tone: Tone.success, enabled: phone.isNotEmpty, onTap: () => openLink(context, Uri.parse('https://wa.me/${waNumber(phone)}')))),
              const SizedBox(width: Gap.sm),
              Expanded(child: _ContactAction(icon: Icons.navigation_rounded, label: 'Navigasi', tone: Tone.accent, enabled: _hasPoint, onTap: () => openLink(context, Uri.parse('https://www.google.com/maps/dir/?api=1&destination=$_lat,$_lng')))),
            ]),
            const SizedBox(height: Gap.md),
            if (str(_c['status'], '') == 'blocked') ...[
              const NoticeBox(
                icon: Icons.lock_outline_rounded,
                tone: Tone.danger,
                message: 'Pelanggan ini diblokir. Pelunasan dan pengaktifan kembali hanya bisa dilakukan oleh admin.',
              ),
              const SizedBox(height: Gap.md),
            ],
            SectionCard(
              title: 'Pelanggan',
              trailing: StatusBadge(str(_c['status'], ''), label: _statusLabel[str(_c['status'], '')] ?? str(_c['status'])),
              children: [
                InfoRow('ID pelanggan', str(_c['customerId'])),
                InfoRow('Username', str(_c['username'])),
                if (str(_c['paymentStatus'], '').isNotEmpty) InfoRow('Pembayaran', _payLabel(str(_c['paymentStatus']))),
                InfoRow('HP', str(_c['phone'])),
                InfoRow('Alamat', str(_c['address'])),
              ],
            ),
            const SizedBox(height: Gap.md),
            SectionCard(title: 'Layanan', children: [
              InfoRow('Paket', profile == null ? '-' : '${str(profile['name'])} (${str(profile['downloadSpeed'])}/${str(profile['uploadSpeed'])})'),
              InfoRow('Area', str((_c['area'] as Map?)?['name'])),
              InfoRow('Router', str((_c['router'] as Map?)?['name'])),
              InfoRow('Jatuh tempo', exp == null ? '-' : DateFormat('d MMM yyyy', 'id_ID').format(exp.toLocal())),
              InfoRow('Koordinat', _hasPoint ? '${_lat!.toStringAsFixed(6)}, ${_lng!.toStringAsFixed(6)}' : 'Belum ada'),
            ]),
          ],
        ),
      ),
    );
  }
}

/// Tombol aksi kontak: ikon di atas label, lebar sama untuk ketiganya.
class _ContactAction extends StatelessWidget {
  const _ContactAction({required this.icon, required this.label, required this.onTap, this.enabled = true, this.tone = Tone.primary});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool enabled;
  final Tone tone;

  @override
  Widget build(BuildContext context) {
    final c = enabled ? context.tone(tone) : context.colors.onSurface.withValues(alpha: 0.38);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: enabled ? onTap : null,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Gap.md),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(icon, color: c, size: 22),
            const SizedBox(height: 4),
            Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c)),
          ]),
        ),
      ),
    );
  }
}
