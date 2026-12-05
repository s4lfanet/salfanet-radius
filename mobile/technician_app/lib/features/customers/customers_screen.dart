import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/api/api_client.dart';
import '../../core/location/gps.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/azure.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/state_views.dart';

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
        if (_search.text.trim().isNotEmpty) 'search': _search.text.trim(),
      });
      final list = maps(res is Map ? res['users'] : null);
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
              Text('Pelanggan', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
              const SizedBox(height: Gap.sm),
              TextField(
                controller: _search,
                textInputAction: TextInputAction.search,
                decoration: const InputDecoration(hintText: 'Cari nama, username, HP, alamat', prefixIcon: Icon(Icons.search)),
                onSubmitted: (_) => _load(reset: true),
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
                  return CustomerTile(_rows[i]);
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
  const CustomerTile(this.c, {super.key});
  final Map<String, dynamic> c;

  @override
  Widget build(BuildContext context) {
    final pay = str(c['paymentStatus'], '');
    final name = str(c['name'], str(c['username']));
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
                Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 2),
                Text('${str(c['username'])} · ${str((c['profile'] as Map?)?['name'])}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: context.colors.onSurfaceVariant)),
                Text(str(c['address']), maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: context.colors.onSurfaceVariant)),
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

  Future<void> _saveLocation() async {
    final id = _c['id'];
    if (id == null) return;
    final ok = await confirmAction(
      context,
      title: 'Perbarui lokasi pelanggan?',
      message: 'Titik pelanggan diganti dengan posisi GPS Anda sekarang. Pastikan Anda berada di rumah pelanggan.',
      confirmLabel: 'Pakai lokasi saya',
    );
    if (!ok || !mounted) return;
    await runAction(context, () async {
      final pos = await readPosition();
      final res = await ApiClient.instance.patch('/api/technician/customers/$id/location', data: {'latitude': pos.latitude, 'longitude': pos.longitude});
      if (res is Map) {
        setState(() => _c = {..._c, 'latitude': res['latitude'], 'longitude': res['longitude']});
      }
    }, success: 'Lokasi pelanggan diperbarui');
  }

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
            Wrap(spacing: Gap.sm, runSpacing: Gap.sm, children: [
              if (phone.isNotEmpty) FilledButton.icon(onPressed: () => openLink(context, Uri(scheme: 'tel', path: phone)), icon: const Icon(Icons.call), label: const Text('Telepon')),
              if (phone.isNotEmpty) OutlinedButton.icon(onPressed: () => openLink(context, Uri.parse('https://wa.me/${waNumber(phone)}')), icon: const Icon(Icons.chat_outlined), label: const Text('WhatsApp')),
              if (_hasPoint) OutlinedButton.icon(onPressed: () => openLink(context, Uri.parse('https://www.google.com/maps/dir/?api=1&destination=$_lat,$_lng')), icon: const Icon(Icons.navigation_outlined), label: const Text('Navigasi')),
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
              InfoRow('Koordinat', _hasPoint ? '$_lat, $_lng' : 'Belum ada'),
            ]),
            const SizedBox(height: Gap.md),
            OutlinedButton.icon(onPressed: _saveLocation, icon: const Icon(Icons.my_location), label: Text(_hasPoint ? 'Perbarui lokasi dari GPS' : 'Simpan lokasi dari GPS')),
          ],
        ),
      ),
    );
  }
}
