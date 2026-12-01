import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/entity_tile.dart';
import '../../core/widgets/state_views.dart';
import '../../models/invoice.dart';
import 'invoice_detail_screen.dart';
import 'invoice_tools.dart';
import 'invoice_provider.dart';
import '../../core/guides/guides.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

class InvoiceListScreen extends StatefulWidget {
  const InvoiceListScreen({super.key});

  @override
  State<InvoiceListScreen> createState() => _InvoiceListScreenState();
}

class _InvoiceListScreenState extends State<InvoiceListScreen> {
  /// Tagihan terpilih di tablet (master-detail); null di ponsel.
  Invoice? _detail;

  Timer? _debounce;
  final _scrollController = ScrollController();
  // Shows a search preset by whoever opened this list (e.g. the dashboard).
  late final _searchController = TextEditingController(text: context.read<InvoiceProvider>().search);
  final Set<String> _selected = {};

  void _toggle(String id) => setState(() => _selected.contains(id) ? _selected.remove(id) : _selected.add(id));

  Future<void> _after(Future<bool> action) async {
    if (await action && mounted) {
      setState(_selected.clear);
      context.read<InvoiceProvider>().load();
    }
  }

  Future<void> _tool(String v) async {
    switch (v) {
      case 'generate':
        return _after(InvoiceTools.generate(context));
      case 'import':
        return _after(InvoiceTools.importCsv(context));
      case 'export':
        return InvoiceTools.export(context);
    }
  }

  PopupMenuItem<String> _item(String v, IconData icon, String label) => PopupMenuItem(
    value: v,
    child: ListTile(leading: Icon(icon), title: Text(label), contentPadding: EdgeInsets.zero),
  );

  PreferredSizeWidget _appBar(InvoiceProvider p) {
    if (_selected.isNotEmpty) {
      return AppBar(
        leading: IconButton(tooltip: 'Batal pilih', icon: const Icon(Icons.close_rounded), onPressed: () => setState(_selected.clear)),
        title: Text('${_selected.length} dipilih'),
        actions: [
          const GuideAction(),
          IconButton(
            tooltip: 'Pilih semua',
            icon: const Icon(Icons.select_all_rounded),
            onPressed: () => setState(() => _selected.addAll(p.invoices.map((i) => i.id))),
          ),
          IconButton(
            tooltip: 'Kirim tagihan',
            icon: const Icon(Icons.send_rounded),
            onPressed: () => _after(InvoiceTools.broadcast(context, _selected.toList())),
          ),
          IconButton(
            tooltip: 'Hapus',
            icon: const Icon(Icons.delete_outline_rounded),
            onPressed: () => _after(InvoiceTools.delete(context, _selected.toList())),
          ),
        ],
      );
    }
    return AppBar(
      title: const Text('Tagihan'),
      actions: [
        const GuideAction(),
        PopupMenuButton<String>(
          tooltip: 'Alat',
          onSelected: _tool,
          itemBuilder: (_) => [
            _item('generate', Icons.auto_awesome_rounded, 'Generate tagihan'),
            _item('import', Icons.upload_file_rounded, 'Impor dari CSV'),
            _item('export', Icons.ios_share_rounded, 'Ekspor Excel'),
          ],
        ),
      ],
    );
  }

  static const _tabs = [('UNPAID', 'Belum Lunas'), ('PAID', 'Lunas'), ('all', 'Semua')];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => context.read<InvoiceProvider>().load());
    _scrollController.addListener(() {
      if (_scrollController.position.pixels > _scrollController.position.maxScrollExtent - 300) {
        context.read<InvoiceProvider>().loadMore();
      }
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    _debounce?.cancel();
    _scrollController.dispose();
    super.dispose();
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => context.read<InvoiceProvider>().setSearch(value.trim()));
  }

  @override
  Widget build(BuildContext context) {
    final list = _buildList(context);
    if (!ListDetailLayout.isTwoPane(context)) return list;
    final d = _detail;
    return ListDetailLayout(
      master: list,
      detail: d == null
          ? null
          : InvoiceDetailScreen(
              key: ValueKey(d.id),
              invoice: d,
              onClose: () {
                setState(() => _detail = null);
                context.read<InvoiceProvider>().load();
              },
            ),
      placeholder: Scaffold(
        body: Center(child: Text('Pilih tagihan untuk melihat detail', style: TextStyle(color: context.colors.onSurfaceVariant))),
      ),
    );
  }

  Widget _buildList(BuildContext context) {
    final p = context.watch<InvoiceProvider>();
    final s = p.stats;
    final twoPane = ListDetailLayout.isTwoPane(context);

    return PopScope(
      canPop: _selected.isEmpty,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) setState(_selected.clear);
      },
      child: Scaffold(
        appBar: _appBar(p),
        floatingActionButton: _selected.isNotEmpty
            ? null
            : FloatingActionButton.extended(
                onPressed: () => _after(InvoiceTools.createManual(context)),
                icon: const Icon(Icons.add_rounded),
                label: const Text('Tagihan'),
              ),
        body: Column(
          children: [
            if (s != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(Gap.page, Gap.sm, Gap.page, 0),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Gap.lg, vertical: Gap.sm),
                    child: Row(
                      children: [
                        Expanded(
                          child: LabeledFigure(
                            label: 'Belum lunas · ${s.unpaid}',
                            value: formatCurrency(s.totalUnpaidAmount),
                            color: context.tone(Tone.warning),
                            valueSize: 16,
                          ),
                        ),
                        Container(width: 1, height: 36, color: context.colors.outlineVariant),
                        const SizedBox(width: Gap.lg),
                        Expanded(
                          child: LabeledFigure(
                            label: 'Lunas · ${s.paid}',
                            value: formatCurrency(s.totalPaidAmount),
                            color: context.tone(Tone.success),
                            valueSize: 16,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            SearchField(hint: 'Cari no. invoice, nama, username', controller: _searchController, onChanged: _onSearchChanged),
            FilterChipRow(options: _tabs, selected: p.status, onSelected: p.setStatus),
            Expanded(
              child: DataStateView(
                loading: p.loading && p.invoices.isEmpty,
                error: p.invoices.isEmpty ? p.error : null,
                onRetry: p.load,
                isEmpty: p.invoices.isEmpty,
                emptyIcon: Icons.receipt_long_outlined,
                emptyMessage: p.status == 'UNPAID' ? 'Semua tagihan sudah lunas' : 'Tidak ada tagihan di filter ini',
                emptyHint: p.search.isNotEmpty ? 'Tidak ada yang cocok dengan "${p.search}".' : null,
                child: RefreshableList(
                  controller: _scrollController,
                  onRefresh: p.load,
                  loadingMore: p.loadingMore,
                  hasFab: true,
                  itemCount: p.invoices.length,
                  itemBuilder: (context, i) {
                    final inv = p.invoices[i];
                    return _InvoiceTile(
                      invoice: inv,
                      selecting: _selected.isNotEmpty,
                      selected: _selected.contains(inv.id),
                      onToggle: () => _toggle(inv.id),
                      highlighted: twoPane && _detail?.id == inv.id,
                      onOpen: twoPane ? () => setState(() => _detail = inv) : null,
                    );
                  },
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _InvoiceTile extends StatelessWidget {
  const _InvoiceTile({required this.invoice, required this.selecting, required this.selected, required this.onToggle, this.highlighted = false, this.onOpen});
  final Invoice invoice;
  final bool highlighted;

  /// Di tablet: tampilkan detail di panel kanan, bukan membuka layar baru.
  final VoidCallback? onOpen;
  final bool selecting;
  final bool selected;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final tile = EntityTile(
      icon: Icons.receipt_long_rounded,
      tone: statusTone(invoice.status),
      title: invoice.customerName ?? invoice.invoiceNumber,
      subtitle: invoice.invoiceNumber,
      meta: invoice.isPaid && invoice.paidAt != null ? 'Dibayar ${formatDate(invoice.paidAt!)}' : 'Jatuh tempo ${formatDate(invoice.dueDate)}',
      onLongPress: onToggle,
      leading: selecting ? Checkbox(value: selected, onChanged: (_) => onToggle()) : null,
      onTap: selecting
          ? onToggle
          : onOpen ?? () async {
              final changed = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => InvoiceDetailScreen(invoice: invoice)));
              if (changed == true && context.mounted) context.read<InvoiceProvider>().load();
            },
      trailing: AmountTrailing(amount: formatCurrency(invoice.amount), pill: StatusPill.status(invoice.status)),
    );
    if (!highlighted) return tile;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: context.colors.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(AppTheme.radiusControl),
      ),
      child: tile,
    );
  }
}
