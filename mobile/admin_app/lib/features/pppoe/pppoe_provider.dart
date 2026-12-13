import 'package:flutter/foundation.dart';

import '../../core/api/api_client.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

import '../../models/pppoe_user.dart';
import 'online_status.dart';

class PppoeProvider extends ChangeNotifier {
  List<PppoeUser> users = [];
  bool loading = false;
  bool loadingMore = false;
  String? error;
  String search = '';
  String? statusFilter; // null = default (excludes stop/pending/rejected)
  String? installerFilter; // null = all, 'none' = no installer yet, else an installer id
  /// Area, router/NAS, status bayar, kolektor, dan rentang jatuh tempo.
  CustomerFilterValue filter = CustomerFilterValue.empty;
  List<FilterOption> areaOptions = const [];
  List<FilterOption> routerOptions = const [];
  List<FilterOption> collectorOptions = const [];
  bool _optionsLoaded = false;
  int page = 1;
  int totalPages = 1;
  int total = 0;

  Future<void> load({bool reset = true}) async {
    if (reset) {
      page = 1;
      loading = true;
    } else {
      loadingMore = true;
    }
    error = null;
    notifyListeners();
    try {
      final res = await ApiClient.instance.get(
        '/api/pppoe/users',
        query: {'page': page, 'limit': 30, if (search.isNotEmpty) 'search': search, if (statusFilter != null) 'status': statusFilter, if (installerFilter != null) 'installerId': installerFilter, ...filter.toQuery()},
      );
      if (res is Map<String, dynamic>) {
        final list = (res['users'] as List? ?? []).map((e) => PppoeUser.fromJson(e as Map<String, dynamic>)).toList();
        total = res['total'] is num ? (res['total'] as num).toInt() : 0;
        totalPages = res['totalPages'] is num ? (res['totalPages'] as num).toInt() : 1;
        if (reset) {
          users = list;
        } else {
          users = [...users, ...list];
        }
        // Show the rows right away; correct the online dots once the
        // fuller check comes back.
        _applyOnline(list);
      }
    } on ApiException catch (e) {
      error = e.message;
    } finally {
      loading = false;
      loadingMore = false;
      notifyListeners();
    }
  }

  Future<void> _applyOnline(List<PppoeUser> subset) async {
    final online = await fetchOnlineUsernames(subset.where((u) => u.status != 'stop').map((u) => u.username));
    if (online == null) return;
    for (final u in subset) {
      u.isOnline = u.status != 'stop' && online.contains(u.username);
    }
    notifyListeners();
  }

  /// Re-checks online state for every loaded row (polled by the list
  /// screen while it's visible, like the web list).
  Future<void> refreshOnline() => _applyOnline(users);

  Future<void> loadMore() async {
    if (loadingMore || page >= totalPages) return;
    page += 1;
    await load(reset: false);
  }

  void setSearch(String q) {
    search = q;
    load();
  }

  void setFilter(CustomerFilterValue value) {
    filter = value;
    load();
  }

  /// Pilihan area, router, dan kolektor untuk lembar filter (sekali per sesi).
  Future<void> loadFilterOptions() async {
    if (_optionsLoaded) return;
    _optionsLoaded = true;
    List<FilterOption> parse(dynamic res, String key) {
      final list = res is Map ? res[key] : null;
      if (list is! List) return const [];
      return [
        for (final e in list)
          if (e is Map && e['id'] != null) FilterOption('${e['id']}', '${e['name'] ?? e['id']}'),
      ];
    }

    Future<List<FilterOption>> safe(String path, String key) async {
      try {
        return parse(await ApiClient.instance.get(path), key);
      } on ApiException {
        return const [];
      }
    }

    areaOptions = await safe('/api/pppoe/areas', 'areas');
    routerOptions = await safe('/api/network/routers', 'routers');
    try {
      final res = await ApiClient.instance.get('/api/pppoe/users/filter-options');
      final list = res is Map ? res['collectors'] : null;
      if (list is List) {
        collectorOptions = [
          for (final c in list)
            if (c is Map) FilterOption('${c['id']}', '${c['name']} (${c['scope']})'),
        ];
      }
    } on ApiException {
      // Filter kolektor disembunyikan bila gagal dimuat.
    }
    notifyListeners();
  }

  void setInstallerFilter(String? installerId) {
    installerFilter = installerId;
    load();
  }

  void setStatusFilter(String? status) {
    statusFilter = status;
    load();
  }
}
