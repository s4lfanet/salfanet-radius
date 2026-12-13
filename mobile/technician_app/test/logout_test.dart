// Keluar harus langsung mengubah status ke belum masuk (layar login muncul) walau server lambat,
// lalu pembersihan sesi selesai di latar. Adapter HTTP palsu hanya di tes.
import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:technician_app/core/api/api_client.dart';
import 'package:technician_app/features/auth/auth_provider.dart';

class _SlowApi implements HttpClientAdapter {
  final gate = Completer<void>();
  int logoutCalls = 0;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    if (options.path.endsWith('/logout')) {
      logoutCalls++;
      await gate.future;
    }
    return ResponseBody.fromString(jsonEncode({'success': true}), 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  test('keluar mengubah status seketika tanpa menunggu server', () async {
    final api = _SlowApi();
    ApiClient.instance.initForTest(api);
    final auth = AuthProvider()..status = AuthStatus.authenticated;
    var notified = 0;
    auth.addListener(() => notified++);

    final done = auth.logout();
    expect(auth.status, AuthStatus.unauthenticated, reason: 'layar login harus muncul sebelum jaringan selesai');
    expect(auth.user, isNull);
    expect(notified, 1);

    api.gate.complete();
    await done;
    expect(api.logoutCalls, 1);
    expect(auth.status, AuthStatus.unauthenticated);
  });
}
