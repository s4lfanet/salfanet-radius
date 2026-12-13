import 'package:flutter/foundation.dart';

import '../../core/api/api_client.dart';
import '../../core/push/push_service.dart';
import '../../models/agent_user.dart';

enum AuthStatus { unknown, authenticated, unauthenticated }

class AuthProvider extends ChangeNotifier {
  AuthStatus status = AuthStatus.unknown;
  AgentUser? user;
  bool loading = false;

  Future<void> bootstrap() async {
    await ApiClient.instance.init();
    var ok = false;
    if (ApiClient.instance.hasToken) {
      try {
        // Any authenticated call tells whether the saved token still works.
        final res = await ApiClient.instance.get('/api/agent/dashboard', query: {'limit': 1});
        final a = res is Map ? res['agent'] : null;
        if (a is Map) {
          user = AgentUser.fromJson(Map<String, dynamic>.from(a));
          ok = true;
        }
      } catch (_) {}
    }
    status = ok ? AuthStatus.authenticated : AuthStatus.unauthenticated;
    notifyListeners();
    if (ok) PushService.instance.onSignedIn();
  }

  /// Step 1. Returns true when a code was sent and must be entered; false
  /// when the server has OTP off and the agent is already signed in.
  Future<bool> requestLogin(String phone) async {
    loading = true;
    notifyListeners();
    try {
      final res = await ApiClient.instance.requestLogin(phone);
      if (res['requireOTP'] == true) return true;
      await _finish(res);
      return false;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> verifyOtp(String phone, String code) async {
    await _signOutTask;
    loading = true;
    notifyListeners();
    try {
      final res = await ApiClient.instance.verifyOtp(phone, code);
      await _finish(res);
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> _finish(Map<String, dynamic> res) async {
    final token = res['token']?.toString();
    if (token == null || token.isEmpty) throw ApiException('Login gagal, token tidak diterima.');
    await ApiClient.instance.setToken(token);
    final a = res['agent'];
    user = a is Map ? AgentUser.fromJson(Map<String, dynamic>.from(a)) : null;
    status = AuthStatus.authenticated;
    PushService.instance.onSignedIn();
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
