import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/crud/crud_list_screen.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/entity_tile.dart';
import '../auth/auth_provider.dart';
import '../network_map/network_map_screen.dart';
import '../olt/olt_status_screen.dart';
import '../olt_alerts/olt_alert_screen.dart';
import '../resources/genieacs_resources.dart';
import '../resources/network_resources.dart';
import '../sessions/session_list_screen.dart';

/// "Jaringan" tab: one-tap shortcuts to the monitoring screens an operator
/// opens most. Every entry opens the same screen as in the Lainnya menu and
/// is filtered by the same permission keys.
class NetworkHubScreen extends StatelessWidget {
  const NetworkHubScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final items = <(IconData, String, String, Tone, String, WidgetBuilder)>[
      (Icons.dns_rounded, 'Status OLT', 'Kondisi OLT & kelola ONU', Tone.accent, 'network.view', (_) => const OltStatusScreen()),
      (Icons.warning_amber_rounded, 'Alert OLT', 'ONU offline, sinyal lemah', Tone.danger, 'network.view', (_) => const OltAlertScreen()),
      (Icons.map_rounded, 'Peta Jaringan', 'OLT, ODC, ODP & pelanggan', Tone.primary, 'network.view', (_) => const NetworkMapScreen()),
      (Icons.wifi_tethering_rounded, 'Sesi Online', 'PPPoE dan hotspot terhubung', Tone.success, 'sessions.view', (_) => const SessionListScreen()),
      (Icons.router_rounded, 'Router / NAS', 'MikroTik, script RADIUS & isolir', Tone.primary, 'routers.view', (_) => CrudListScreen(config: routersConfig())),
      (Icons.settings_remote_rounded, 'GenieACS', 'Perangkat ONT dan pengaturan ACS', Tone.accent, 'settings.genieacs', (_) => const GenieacsScreen()),
    ];
    final visible = [for (final i in items) if (user?.can(i.$5) ?? true) i];
    return Scaffold(
      appBar: AppBar(title: const Text('Jaringan')),
      body: visible.isEmpty
          ? const Center(child: Text('Tidak ada menu jaringan untuk akun ini.'))
          : LayoutBuilder(builder: (context, c) {
              final cols = c.maxWidth >= 840 ? 3 : (c.maxWidth >= 600 ? 2 : 1);
              return GridView.builder(
                padding: EdgeInsets.fromLTRB(Gap.page, Gap.md, Gap.page, listBottomPadding(context)),
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  mainAxisSpacing: Gap.sm,
                  crossAxisSpacing: Gap.sm,
                  mainAxisExtent: 76,
                ),
                itemCount: visible.length,
                itemBuilder: (context, i) {
                  final e = visible[i];
                  return Card(
                    clipBehavior: Clip.antiAlias,
                    child: ListTile(
                      leading: RoleIconTile(icon: e.$1, color: context.tone(e.$4), size: 44),
                      title: Text(e.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text(e.$3, maxLines: 1, overflow: TextOverflow.ellipsis),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: e.$6)),
                    ),
                  );
                },
              );
            }),
    );
  }
}
