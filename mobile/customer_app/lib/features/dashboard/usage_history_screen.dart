import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/formatters.dart';
import '../../core/theme/feature_colors.dart';
import '../../core/widgets/state_views.dart';
import '../../models/dashboard_data.dart';

class UsageHistoryScreen extends StatefulWidget {
  const UsageHistoryScreen({super.key, this.overview});

  final DashboardData? overview;

  @override
  State<UsageHistoryScreen> createState() => _UsageHistoryScreenState();
}

class _UsageHistoryScreenState extends State<UsageHistoryScreen> {
  late Future<_UsageHistory> _history;

  @override
  void initState() {
    super.initState();
    _history = _load();
  }

  Future<_UsageHistory> _load() async {
    try {
      final response = await ApiClient.instance.get(
        '/api/customer/usage',
        query: const {'history': 'sessions'},
      );
      final data = response['data'];
      if (response['success'] == true && data is Map<String, dynamic>) {
        final sessions = data['sessions'];
        if (sessions is List) {
          return _UsageHistory(
            sessions: [
              for (final row in sessions.whereType<Map<String, dynamic>>())
                _UsageSession.fromJson(row),
            ],
            hasMore: data['hasMore'] == true,
          );
        }
        // Older servers ignore the history parameter and return monthly usage.
        if (data['download'] is num && data['upload'] is num) {
          return _UsageHistory(
            monthly: (
              download: (data['download'] as num).toInt(),
              upload: (data['upload'] as num).toInt(),
            ),
          );
        }
      }
      throw const FormatException('Format riwayat tidak dikenal');
    } on ApiException catch (e) {
      final overview = widget.overview;
      if (e.statusCode == 401 || e.statusCode == 403 || overview == null)
        rethrow;
      return _UsageHistory(
        monthly: (
          download: overview.downloadBytes,
          upload: overview.uploadBytes,
        ),
      );
    }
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
          if (history.monthly case final monthly?) {
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Pemakaian bulan ini',
                          style: Theme.of(context).textTheme.titleSmall,
                        ),
                        const SizedBox(height: 10),
                        _UsageTotals(
                          download: monthly.download,
                          upload: monthly.upload,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Riwayat per sesi belum tersedia dari server. Ringkasan bulan ini tetap bisa dilihat.',
                ),
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: _reload,
                  child: const Text('Muat ulang'),
                ),
              ],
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
                        _UsageTotals(
                          download: session.download,
                          upload: session.upload,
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

class _UsageHistory {
  const _UsageHistory({
    this.sessions = const [],
    this.hasMore = false,
    this.monthly,
  });
  final List<_UsageSession> sessions;
  final bool hasMore;
  final ({int download, int upload})? monthly;
}

class _UsageTotals extends StatelessWidget {
  const _UsageTotals({required this.download, required this.upload});
  final int download;
  final int upload;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: StatBlock(label: 'Unduh', value: formatBytes(download)),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: StatBlock(label: 'Unggah', value: formatBytes(upload)),
        ),
      ],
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
