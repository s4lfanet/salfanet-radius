import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/entity_tile.dart';
import '../../core/widgets/state_views.dart';
import '../../models/ticket.dart';
import 'ticket_detail_screen.dart';
import '../../core/crud/crud_list_screen.dart';
import 'ticket_provider.dart';
import 'ticket_tools.dart';
import '../../core/guides/guides.dart';

const ticketStatusOptions = [
  ('OPEN', 'Baru'),
  ('IN_PROGRESS', 'Diproses'),
  ('WAITING_CUSTOMER', 'Menunggu Pelanggan'),
  ('RESOLVED', 'Selesai'),
  ('CLOSED', 'Ditutup'),
];

Tone priorityTone(String priority) {
  switch (priority.toUpperCase()) {
    case 'URGENT':
      return Tone.danger;
    case 'HIGH':
      return Tone.warning;
    case 'LOW':
      return Tone.neutral;
    default:
      return Tone.primary;
  }
}

String priorityLabel(String priority) =>
    const {'URGENT': 'Mendesak', 'HIGH': 'Tinggi', 'MEDIUM': 'Sedang', 'LOW': 'Rendah'}[priority.toUpperCase()] ?? priority;

class TicketListScreen extends StatelessWidget {
  const TicketListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(create: (_) => TicketProvider()..load(), child: const _View());
  }
}

class _View extends StatefulWidget {
  const _View();

  @override
  State<_View> createState() => _ViewState();
}

class _ViewState extends State<_View> {
  /// Tiket terpilih di tablet (master-detail); null di ponsel.
  Ticket? _selected;

  @override
  Widget build(BuildContext context) {
    final p = context.watch<TicketProvider>();
    final twoPane = ListDetailLayout.isTwoPane(context);
    final list = _list(context, p, twoPane);
    if (!twoPane) return list;
    final selected = _selected;
    return ListDetailLayout(
      master: list,
      detail: selected == null
          ? null
          : TicketDetailScreen(key: ValueKey(selected.id), ticket: selected, onClose: () => setState(() => _selected = null)),
      placeholder: Scaffold(
        body: Center(
          child: Text('Pilih tiket untuk melihat percakapan', style: TextStyle(color: context.colors.onSurfaceVariant)),
        ),
      ),
    );
  }

  Widget _list(BuildContext context, TicketProvider p, bool twoPane) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tiket Bantuan'),
        actions: [
          const GuideAction(),
          IconButton(tooltip: 'Kategori tiket', icon: const Icon(Icons.label_rounded), onPressed: () => CrudListScreen.open(context, ticketCategoriesConfig())),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          if (await dispatchTicket(context)) p.load();
        },
        icon: const Icon(Icons.add_rounded),
        label: const Text('Tiket'),
      ),
      body: Column(
        children: [
          FilterChipRow(options: ticketStatusOptions, selected: p.status, onSelected: p.setStatus),
          Expanded(
            child: DataStateView(
              loading: p.loading,
              error: p.error,
              onRetry: p.load,
              isEmpty: p.tickets.isEmpty,
              emptyIcon: Icons.support_agent_outlined,
              emptyMessage: 'Tidak ada tiket di status ini',
              emptyHint: p.status == 'OPEN' ? 'Tiket baru dari pelanggan akan muncul di sini.' : null,
              child: RefreshableList(
                onRefresh: p.load,
                hasFab: true,
                itemCount: p.tickets.length,
                itemBuilder: (context, i) => _Tile(
                  ticket: p.tickets[i],
                  selected: twoPane && _selected?.id == p.tickets[i].id,
                  onSelect: twoPane ? () => setState(() => _selected = p.tickets[i]) : null,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile({required this.ticket, this.selected = false, this.onSelect});
  final Ticket ticket;
  final bool selected;

  /// Di tablet: pilih tiket untuk panel kanan alih-alih membuka halaman baru.
  final VoidCallback? onSelect;

  @override
  Widget build(BuildContext context) {
    final tile = EntityTile(
      icon: Icons.support_agent_rounded,
      tone: priorityTone(ticket.priority),
      title: ticket.subject,
      subtitle: '${ticket.customerName} · #${ticket.ticketNumber}',
      meta: [
        formatRelativeTime(ticket.updatedAt ?? ticket.createdAt),
        ticket.isAssigned ? (ticket.assignedToName ?? 'Ditangani') : 'Belum ditangani',
        if (ticket.messageCount > 0) '${ticket.messageCount} balasan',
        if (ticket.categoryName != null) ticket.categoryName!,
      ].join(' · '),
      trailing: StatusPill(label: priorityLabel(ticket.priority), tone: priorityTone(ticket.priority)),
      onTap: () async {
        if (onSelect != null) {
          onSelect!();
          return;
        }
        final provider = context.read<TicketProvider>();
        await Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => ChangeNotifierProvider.value(
              value: provider,
              child: TicketDetailScreen(ticket: ticket),
            ),
          ),
        );
        provider.load();
      },
    );
    if (!selected) return tile;
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border.all(color: context.colors.primary, width: 2),
        borderRadius: BorderRadius.circular(AppTheme.radiusCard),
      ),
      child: tile,
    );
  }
}
