import 'package:flutter/foundation.dart';

import '../../core/api/api_client.dart';
import '../../models/ticket.dart';

class TicketProvider extends ChangeNotifier {
  /// Semua tiket dari server; filter status dilakukan di sisi aplikasi
  /// supaya total dan jumlah per status tampil tanpa permintaan tambahan.
  List<Ticket> allTickets = [];
  bool loading = false;
  String? error;

  /// 'ALL' menampilkan semua tiket.
  String status = 'ALL';

  List<Ticket> get tickets =>
      status == 'ALL' ? allTickets : allTickets.where((t) => t.status.toUpperCase() == status).toList();

  int countFor(String s) =>
      s == 'ALL' ? allTickets.length : allTickets.where((t) => t.status.toUpperCase() == s).length;

  static const statusOptions = ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED'];

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final res = await ApiClient.instance.get('/api/tickets');
      if (res is List) {
        allTickets = res.map((e) => Ticket.fromJson(e as Map<String, dynamic>)).toList();
      }
    } on ApiException catch (e) {
      error = e.message;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  void setStatus(String s) {
    status = s;
    notifyListeners();
  }

  Future<void> updateTicketStatus(String id, String newStatus) async {
    await ApiClient.instance.put('/api/tickets', data: {'id': id, 'status': newStatus});
    await load();
  }
}

class TicketMessagesProvider extends ChangeNotifier {
  TicketMessagesProvider(this.ticketId);
  final String ticketId;

  List<TicketMessage> messages = [];
  bool loading = false;
  bool sending = false;
  String? error;

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final res = await ApiClient.instance.get('/api/tickets/messages', query: {'ticketId': ticketId, 'includeInternal': true});
      if (res is List) {
        messages = res.map((e) => TicketMessage.fromJson(e as Map<String, dynamic>)).toList();
      }
    } on ApiException catch (e) {
      error = e.message;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  /// Uploads one photo or PDF and returns the path the reply should carry.
  Future<String> uploadAttachment(String path, String name) async {
    final res = await ApiClient.instance.upload('/api/tickets/upload', path, filename: name);
    final url = res is Map ? res['url']?.toString() : null;
    if (url == null || url.isEmpty) {
      throw ApiException(res is Map ? (res['error']?.toString() ?? 'Lampiran gagal diunggah.') : 'Lampiran gagal diunggah.');
    }
    return url;
  }

  Future<void> reply({required String senderName, required String message, bool isInternal = false, List<String> attachments = const []}) async {
    sending = true;
    notifyListeners();
    try {
      await ApiClient.instance.post(
        '/api/tickets/messages',
        data: {
          'ticketId': ticketId,
          'senderType': 'ADMIN',
          'senderName': senderName,
          'message': message,
          'isInternal': isInternal,
          if (attachments.isNotEmpty) 'attachments': attachments,
        },
      );
      await load();
    } finally {
      sending = false;
      notifyListeners();
    }
  }
}
