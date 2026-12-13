import 'package:flutter/foundation.dart';

import '../../core/api/api_client.dart';
import '../../core/push/push_service.dart';
import '../../models/technician_user.dart';

enum AuthStatus { unknown, authenticated, unauthenticated }

class AuthProvider extends ChangeNotifier {
  AuthStatus status = AuthStatus.unknown;
  TechnicianUser? user;
  String? error;
  bool loading = false;

  Future<void> bootstrap() async {
    await ApiClient.instance.init();
    final ok = await _fetchSession();
    status = ok ? AuthStatus.authenticated : AuthStatus.unauthenticated;
    if (ok) await PushService.instance.onSignedIn();
    notifyListeners();
  }

  Future<bool> _fetchSession() async {
    try {
      final session = await ApiClient.instance.fetchSession();
      if (session == null) return false;
      user = TechnicianUser.fromJson(session);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> login(String username, String password) async {
    await _signOutTask;
    loading = true;
    error = null;
    notifyListeners();
    try {
      await ApiClient.instance.signIn(username, password);
      final ok = await _fetchSession();
      if (!ok) throw ApiException('Login gagal, sesi tidak ditemukan.');
      status = AuthStatus.authenticated;
      await PushService.instance.onSignedIn();
    } on ApiException catch (e) {
      error = e.message;
      rethrow;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  /// Pembersihan sesi yang masih berjalan setelah keluar; login berikutnya menunggunya agar tidak menghapus sesi baru.
  Future<void>? _signOutTask;

  Future<void> logout() async {
    // Layar login tampil seketika. Pembersihan token push dan sesi server berjalan sesudahnya,
    // karena pada jaringan lambat keduanya bisa memakan puluhan detik tanpa umpan balik.
    user = null;
    status = AuthStatus.unauthenticated;
    notifyListeners();
    final task = _cleanUpSession();
    _signOutTask = task;
    await task;
  }

  Future<void> _cleanUpSession() async {
    try {
      await PushService.instance.onSigningOut().timeout(const Duration(seconds: 8));
    } catch (_) {
      // Best-effort — pembersihan token push tidak boleh menahan keluar.
    }
    try {
      await ApiClient.instance.signOut();
    } catch (_) {
      // Sesi lokal sudah dianggap berakhir; server akan mengakhiri sesinya sendiri.
    }
  }

  /// Called by ApiClient when any request comes back 401.
  void forceLogout() {
    if (status != AuthStatus.authenticated) return;
    PushService.instance.signedIn = false;
    ApiClient.instance.clearSession();
    user = null;
    status = AuthStatus.unauthenticated;
    notifyListeners();
  }
}
