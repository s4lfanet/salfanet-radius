import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../core/api/api_client.dart';
import '../../core/push/push_service.dart';
import 'notifications_screen.dart';

const _store = FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));
const _seenKey = 'notif_seen_at';

/// Menandai semua notifikasi sampai sekarang sudah dilihat (disimpan di HP).
Future<void> markNotificationsSeen() async {
  try {
    await _store.write(key: _seenKey, value: DateTime.now().toUtc().toIso8601String());
  } catch (_) {}
}

/// Ikon lonceng dengan angka notifikasi yang belum dilihat. Dihitung dari
/// daftar notifikasi teknisi sejak terakhir layar Notifikasi dibuka, dan
/// diperbarui saat ada push masuk atau aplikasi dibuka kembali.
class NotificationBell extends StatefulWidget {
  const NotificationBell({super.key});

  @override
  State<NotificationBell> createState() => _NotificationBellState();
}

class _NotificationBellState extends State<NotificationBell> {
  int _unread = 0;

  @override
  void initState() {
    super.initState();
    PushService.instance.incoming.addListener(_refresh);
    _refresh();
  }

  @override
  void dispose() {
    PushService.instance.incoming.removeListener(_refresh);
    super.dispose();
  }

  Future<void> _refresh() async {
    try {
      final week = DateTime.now().toUtc().subtract(const Duration(days: 7));
      var since = DateTime.tryParse(await _store.read(key: _seenKey) ?? '')?.toUtc() ?? week;
      if (since.isBefore(week)) since = week;
      final res = await ApiClient.instance.get('/api/technician/notifications', query: {'since': since.toIso8601String()});
      final list = (res is Map ? res['notifications'] : null) as List? ?? const [];
      final count = list.whereType<Map>().where((n) {
        final created = DateTime.tryParse('${n['createdAt']}');
        return created != null && created.isAfter(since);
      }).length;
      if (mounted && count != _unread) setState(() => _unread = count);
    } catch (_) {
      // Lonceng tetap tampil tanpa angka bila gagal memuat.
    }
  }

  Future<void> _open() async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NotificationsScreen()));
    if (mounted) _refresh();
  }

  @override
  Widget build(BuildContext context) {
    final label = _unread > 0 ? 'Notifikasi, $_unread belum dilihat' : 'Notifikasi';
    return Semantics(
      button: true,
      label: label,
      child: ExcludeSemantics(
        child: InkResponse(
          onTap: _open,
          radius: 28,
          child: SizedBox(
            width: 48,
            height: 48,
            child: Stack(alignment: Alignment.center, children: [
              const Icon(Icons.notifications_outlined, color: Colors.white, size: 26),
              if (_unread > 0)
                Positioned(
                  right: 6,
                  top: 6,
                  child: Container(
                    constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    decoration: BoxDecoration(color: const Color(0xFFEF4444), borderRadius: BorderRadius.circular(9), border: Border.all(color: Colors.white, width: 1.5)),
                    alignment: Alignment.center,
                    child: Text(_unread > 9 ? '9+' : '$_unread', style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800, height: 1)),
                  ),
                ),
            ]),
          ),
        ),
      ),
    );
  }
}
