import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/formatters.dart';
import '../../core/theme/feature_colors.dart';
import '../../core/widgets/state_views.dart';
import '../../models/dashboard_data.dart';

class UsageHistoryScreen extends StatefulWidget {
  const UsageHistoryScreen({super.key});

  @override
  State<UsageHistoryScreen> createState() => _UsageHistoryScreenState();
}

class _UsageHistoryScreenState extends State<UsageHistoryScreen> {
  late Future<({List<_UsageSession> sessions, bool hasMore})> _history;

  @override
  void initState() {
    super.initState();
    _history = _load();
  }

  Future<({List<_UsageSession> sessions, bool hasMore})> _load() async {
    final response = await ApiClient.instance.get(
      '/api/customer/usage',
      query: const {'history': 'sessions'},
    );
    final data = response['data'];
    if (response['success'] != true ||
        data is! Map<String, dynamic> ||
        data['sessions'] is! List) {
      throw const FormatException('Riwayat belum tersedia');
    }
    return (
      sessions: [
        for (final row
            in (data['sessions'] as List).whereType<Map<String, dynamic>>())
          _UsageSession.fromJson(row),
      ],
      hasMore: data['hasMore'] == true,
    );
  }

  void _reload() => setState(() => _history = _load());

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: featureAppBar(
        title: 'Riwayat Pemakaian',
        icon: Icons.history_rounded,
        accent: FeatureColors.invoice,
      ),
      body: FutureBuilder(
        future: _history,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: AppLoadingState(label: 'Memuat riwayat pemakaian...'),
            );
          }
          final history = snapshot.data;
          if (history == null) {
            return ScrollableCenter(
              child: AppErrorState(
                message: 'Riwayat pemakaian belum bisa dimuat.',
                onRetry: _reload,
              ),
            );
          }
          if (history.sessions.isEmpty) {
            return ScrollableCenter(
              child: AppEmptyState(
                icon: Icons.history_rounded,
                accent: FeatureColors.invoice,
                title: 'Belum ada riwayat',
                message: 'Sesi internet yang selesai dalam 30 hari terakhir akan tampil di sini.',
                action: TextButton(
                  onPressed: _reload,
                  child: const Text('Muat ulang'),
                ),
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              _reload();
              try {
                await _history;
              } catch (_) {
                // FutureBuilder shows the retry state.
              }
            },
            child: ListView.separated(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              itemCount: history.sessions.length + 1,
              separatorBuilder: (_, _) => const SizedBox(height: 8),
              itemBuilder: (context, index) {
                if (index == 0) {
                  return Text(
                    history.hasMore
                        ? '50 sesi selesai terbaru dalam 30 hari terakhir.'
                        : 'Sesi selesai dalam 30 hari terakhir.',
                    style: Theme.of(context).textTheme.bodySmall,
                  );
                }
                final session = history.sessions[index - 1];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Selesai ${formatDateTime(session.endedAt.toLocal())}',
                          style: Theme.of(context).textTheme.titleSmall,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Mulai ${formatDateTime(session.startedAt.toLocal())}',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: StatBlock(
                                label: 'Unduh',
                                value: formatBytes(session.download),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: StatBlock(
                                label: 'Unggah',
                                value: formatBytes(session.upload),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}

class _UsageSession {
  const _UsageSession({
    required this.startedAt,
    required this.endedAt,
    required this.download,
    required this.upload,
  });

  final DateTime startedAt;
  final DateTime endedAt;
  final int download;
  final int upload;

  factory _UsageSession.fromJson(Map<String, dynamic> json) {
    return _UsageSession(
      startedAt: DateTime.parse(json['startedAt'] as String),
      endedAt: DateTime.parse(json['endedAt'] as String),
      download: (json['download'] as num).toInt(),
      upload: (json['upload'] as num).toInt(),
    );
  }
}
