import 'package:flutter/material.dart';

/// Pilihan satu item filter (id + nama), mis. area, router/NAS, kolektor.
class FilterOption {
  const FilterOption(this.id, this.name);
  final String id;
  final String name;
}

/// Status pembayaran yang dikenali server (`paymentStatus`).
const kPaymentFilterOptions = <FilterOption>[
  FilterOption('unpaid', 'Belum bayar'),
  FilterOption('overdue', 'Lewat jatuh tempo'),
  FilterOption('paid', 'Sudah bayar'),
  FilterOption('none', 'Belum ada tagihan'),
];

/// Nilai filter daftar pelanggan. Kosong = tanpa filter.
/// Tanggal disimpan sebagai [DateTime] lokal (hanya tanggalnya) dan dikirim
/// ke server sebagai YYYY-MM-DD, dihitung terhadap jatuh tempo tagihan.
class CustomerFilterValue {
  const CustomerFilterValue({this.areaId, this.routerId, this.paymentStatus, this.collectorId, this.dueFrom, this.dueTo});

  final String? areaId;
  final String? routerId;
  final String? paymentStatus;
  final String? collectorId;
  final DateTime? dueFrom;
  final DateTime? dueTo;

  static const empty = CustomerFilterValue();

  int get activeCount => [areaId, routerId, paymentStatus, collectorId].where((e) => e != null).length + (dueFrom != null || dueTo != null ? 1 : 0);

  bool get isEmpty => activeCount == 0;

  /// Parameter query untuk API; hanya yang terisi.
  Map<String, String> toQuery() => {
        if (areaId != null) 'areaId': areaId!,
        if (routerId != null) 'routerId': routerId!,
        if (paymentStatus != null) 'paymentStatus': paymentStatus!,
        if (collectorId != null) 'collectorId': collectorId!,
        if (dueFrom != null) 'dueFrom': isoDate(dueFrom!),
        if (dueTo != null) 'dueTo': isoDate(dueTo!),
      };

  static String isoDate(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  /// Format tampilan tanggal-bulan-tahun (dd-mm-yyyy).
  static String showDate(DateTime d) => '${d.day.toString().padLeft(2, '0')}-${d.month.toString().padLeft(2, '0')}-${d.year}';
}

/// Tombol filter dengan lencana jumlah filter aktif.
class CustomerFilterButton extends StatelessWidget {
  const CustomerFilterButton({super.key, required this.count, required this.onPressed});
  final int count;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Semantics(
      button: true,
      label: count == 0 ? 'Filter pelanggan' : 'Filter pelanggan, $count aktif',
      child: OutlinedButton.icon(
        onPressed: onPressed,
        icon: const Icon(Icons.tune_rounded, size: 18),
        label: Text(count == 0 ? 'Filter' : 'Filter ($count)'),
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(0, 44),
          foregroundColor: count == 0 ? cs.onSurface : cs.primary,
        ),
      ),
    );
  }
}

/// Lembar filter lengkap. Tiap bagian hanya tampil jika daftar pilihannya
/// diberikan; [showDueRange] dan [collectors] disesuaikan dengan hak role.
/// Mengembalikan nilai baru, atau null bila ditutup tanpa menerapkan.
Future<CustomerFilterValue?> showCustomerFilterSheet(
  BuildContext context, {
  required CustomerFilterValue value,
  List<FilterOption> areas = const [],
  List<FilterOption> routers = const [],
  List<FilterOption> collectors = const [],
  bool showPayment = true,
  bool showDueRange = true,
}) {
  return showModalBottomSheet<CustomerFilterValue>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    useSafeArea: true,
    builder: (_) => _CustomerFilterSheet(
      initial: value,
      areas: areas,
      routers: routers,
      collectors: collectors,
      showPayment: showPayment,
      showDueRange: showDueRange,
    ),
  );
}

class _CustomerFilterSheet extends StatefulWidget {
  const _CustomerFilterSheet({
    required this.initial,
    required this.areas,
    required this.routers,
    required this.collectors,
    required this.showPayment,
    required this.showDueRange,
  });
  final CustomerFilterValue initial;
  final List<FilterOption> areas;
  final List<FilterOption> routers;
  final List<FilterOption> collectors;
  final bool showPayment;
  final bool showDueRange;

  @override
  State<_CustomerFilterSheet> createState() => _CustomerFilterSheetState();
}

class _CustomerFilterSheetState extends State<_CustomerFilterSheet> {
  late String? _area = widget.initial.areaId;
  late String? _router = widget.initial.routerId;
  late String? _pay = widget.initial.paymentStatus;
  late String? _collector = widget.initial.collectorId;
  late DateTime? _from = widget.initial.dueFrom;
  late DateTime? _to = widget.initial.dueTo;

  Widget _dropdown(String label, IconData icon, String? value, List<FilterOption> options, String allLabel, ValueChanged<String?> onChanged) {
    final selected = options.any((o) => o.id == value) ? value : null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: DropdownButtonFormField<String>(
        key: ValueKey('$label-$selected'),
        initialValue: selected ?? '',
        isExpanded: true,
        decoration: InputDecoration(labelText: label, prefixIcon: Icon(icon, size: 20), isDense: true),
        items: [
          DropdownMenuItem(value: '', child: Text(allLabel)),
          for (final o in options) DropdownMenuItem(value: o.id, child: Text(o.name, overflow: TextOverflow.ellipsis)),
        ],
        onChanged: (v) => setState(() => onChanged(v == null || v.isEmpty ? null : v)),
      ),
    );
  }

  Future<void> _pick({required bool from}) async {
    final now = DateTime.now();
    final current = from ? _from : _to;
    final picked = await showDatePicker(
      context: context,
      initialDate: current ?? now,
      firstDate: DateTime(now.year - 5),
      lastDate: DateTime(now.year + 3),
      helpText: from ? 'Jatuh tempo dari tanggal' : 'Jatuh tempo sampai tanggal',
    );
    if (picked == null || !mounted) return;
    setState(() {
      if (from) {
        _from = picked;
        if (_to != null && _to!.isBefore(picked)) _to = picked;
      } else {
        _to = picked;
        if (_from != null && _from!.isAfter(picked)) _from = picked;
      }
    });
  }

  Widget _dateField(String label, DateTime? value, bool from) {
    return Expanded(
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () => _pick(from: from),
        child: InputDecorator(
          decoration: InputDecoration(
            labelText: label,
            isDense: true,
            prefixIcon: const Icon(Icons.event_rounded, size: 20),
            suffixIcon: value == null
                ? null
                : IconButton(
                    tooltip: 'Hapus tanggal',
                    icon: const Icon(Icons.close_rounded, size: 18),
                    onPressed: () => setState(() => from ? _from = null : _to = null),
                  ),
          ),
          child: Text(value == null ? 'dd-mm-yyyy' : CustomerFilterValue.showDate(value), style: value == null ? TextStyle(color: Theme.of(context).hintColor) : null),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(left: 16, right: 16, bottom: MediaQuery.viewInsetsOf(context).bottom + 16),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Filter pelanggan', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            if (widget.areas.isNotEmpty) _dropdown('Area', Icons.map_outlined, _area, widget.areas, 'Semua area', (v) => _area = v),
            if (widget.routers.isNotEmpty) _dropdown('Router / NAS', Icons.router_outlined, _router, widget.routers, 'Semua router', (v) => _router = v),
            if (widget.showPayment) _dropdown('Status pembayaran', Icons.payments_outlined, _pay, kPaymentFilterOptions, 'Semua status', (v) => _pay = v),
            if (widget.collectors.isNotEmpty) _dropdown('Kolektor', Icons.account_balance_wallet_outlined, _collector, widget.collectors, 'Semua kolektor', (v) => _collector = v),
            if (widget.showDueRange) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text('Jatuh tempo tagihan', style: Theme.of(context).textTheme.labelLarge),
              ),
              Row(
                children: [
                  _dateField('Dari tanggal', _from, true),
                  const SizedBox(width: 8),
                  _dateField('Sampai tanggal', _to, false),
                ],
              ),
              const SizedBox(height: 12),
            ],
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    style: OutlinedButton.styleFrom(minimumSize: const Size(0, 48)),
                    onPressed: () => Navigator.pop(context, CustomerFilterValue.empty),
                    child: const Text('Atur ulang'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton(
                    style: FilledButton.styleFrom(minimumSize: const Size(0, 48)),
                    onPressed: () => Navigator.pop(
                      context,
                      CustomerFilterValue(areaId: _area, routerId: _router, paymentStatus: _pay, collectorId: _collector, dueFrom: _from, dueTo: _to),
                    ),
                    child: const Text('Terapkan'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
