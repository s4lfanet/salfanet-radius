import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:battery_plus/battery_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:path_provider/path_provider.dart';

import '../api/api_client.dart';

/// Sends the phone's position to the server while the technician is on shift.
///
/// The server decides whether tracking is on (consent given, checked in, not on a
/// break): [sync] asks it and starts or stops the location stream to match. While the
/// stream runs, Android shows a foreground-service notification, so the technician always
/// sees that tracking is active. Points are buffered on disk and re-sent after an outage.
class TrackingController extends ChangeNotifier {
  static const _maxBuffered = 2000;
  static const _batchSize = 100;

  bool active = false;

  /// Why tracking is off: NO_CONSENT, DISABLED, NOT_ON_SHIFT, ON_BREAK or NO_PERMISSION.
  String? reason;
  int pending = 0;
  DateTime? lastSent;

  StreamSubscription<Position>? _sub;
  Timer? _flushTimer;
  final List<Map<String, dynamic>> _buffer = [];
  bool _flushing = false;
  bool _loaded = false;

  /// Ask the server whether tracking should run, and start or stop to match.
  Future<void> sync() async {
    try {
      final res = await ApiClient.instance.get('/api/tracking/status');
      final m = res is Map ? res : const {};
      reason = m['reason']?.toString();
      if (m['active'] == true) {
        await _start();
      } else {
        await _stop();
      }
    } on ApiException {
      // Keep the current state; the next sync retries.
    } catch (_) {
      // Geolocator or platform error while starting: report it instead of an unhandled error.
      active = false;
      reason = 'NO_PERMISSION';
    }
    notifyListeners();
  }

  Future<void> _start() async {
    if (_sub != null) {
      active = true;
      return;
    }
    if (!await Geolocator.isLocationServiceEnabled()) {
      active = false;
      reason = 'NO_PERMISSION';
      return;
    }
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
    if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
      active = false;
      reason = 'NO_PERMISSION';
      return;
    }
    await _loadBuffer();
    final settings = AndroidSettings(
      accuracy: LocationAccuracy.high,
      distanceFilter: 0,
      intervalDuration: const Duration(seconds: 60),
      foregroundNotificationConfig: const ForegroundNotificationConfig(
        notificationTitle: 'Salfanet Teknisi',
        notificationText: 'Lokasi dikirim selama shift berlangsung',
        enableWakeLock: true,
        setOngoing: true,
      ),
    );
    _sub = Geolocator.getPositionStream(locationSettings: settings).listen(
      _onPosition,
      onError: (Object _) {
        // A stream error (GPS switched off) ends the stream; the next sync restarts it.
        _sub?.cancel();
        _sub = null;
        active = false;
        reason = 'NO_PERMISSION';
        notifyListeners();
      },
    );
    _flushTimer ??= Timer.periodic(const Duration(minutes: 2), (_) => _flush());
    active = true;
  }

  Future<void> _stop() async {
    await _sub?.cancel();
    _sub = null;
    _flushTimer?.cancel();
    _flushTimer = null;
    if (active) await _flush();
    active = false;
  }

  /// Sign-out: stop and drop whatever was not sent.
  Future<void> reset() async {
    await _sub?.cancel();
    _sub = null;
    _flushTimer?.cancel();
    _flushTimer = null;
    _buffer.clear();
    pending = 0;
    active = false;
    await _persist();
    notifyListeners();
  }

  Future<void> _onPosition(Position p) async {
    int? battery;
    try {
      battery = await Battery().batteryLevel;
    } catch (_) {}
    _buffer.add({
      'lat': p.latitude,
      'lng': p.longitude,
      'accuracy': p.accuracy,
      if (p.speed >= 0) 'speed': p.speed,
      if (battery != null) 'battery': battery,
      'mock': p.isMocked,
      'recordedAt': p.timestamp.toUtc().toIso8601String(),
    });
    if (_buffer.length > _maxBuffered) _buffer.removeRange(0, _buffer.length - _maxBuffered);
    pending = _buffer.length;
    await _persist();
    if (_buffer.length >= 3) await _flush();
    notifyListeners();
  }

  Future<void> _flush() async {
    if (_flushing || _buffer.isEmpty) return;
    _flushing = true;
    try {
      while (_buffer.isNotEmpty) {
        final batch = _buffer.take(_batchSize).toList();
        final res = await ApiClient.instance.post('/api/tracking/ping', data: {'points': batch});
        _buffer.removeRange(0, batch.length);
        lastSent = DateTime.now();
        if (res is Map && res['trackingActive'] == false) {
          // The server turned tracking off (break, check-out, consent withdrawn): stop sending.
          reason = res['reason']?.toString();
          _buffer.clear();
          await _sub?.cancel();
          _sub = null;
          _flushTimer?.cancel();
          _flushTimer = null;
          active = false;
          break;
        }
      }
    } on ApiException catch (e) {
      // Offline or server error: the points stay buffered for the next flush. A 400/422 means the
      // server will never accept this batch, so it is dropped instead of retried forever.
      final code = e.statusCode;
      if (code == 400 || code == 422) {
        _buffer.removeRange(0, _buffer.length < _batchSize ? _buffer.length : _batchSize);
      }
    } finally {
      pending = _buffer.length;
      _flushing = false;
      await _persist();
      notifyListeners();
    }
  }

  Future<File> _file() async {
    final dir = await getApplicationSupportDirectory();
    return File('${dir.path}/tracking_buffer.json');
  }

  Future<void> _loadBuffer() async {
    if (_loaded) return;
    _loaded = true;
    try {
      final f = await _file();
      if (await f.exists()) {
        final raw = jsonDecode(await f.readAsString());
        if (raw is List) {
          for (final e in raw) {
            if (e is Map) _buffer.add(Map<String, dynamic>.from(e));
          }
        }
      }
    } catch (_) {}
    pending = _buffer.length;
  }

  Future<void> _persist() async {
    try {
      final f = await _file();
      await f.writeAsString(jsonEncode(_buffer));
    } catch (_) {}
  }

  @override
  void dispose() {
    _sub?.cancel();
    _flushTimer?.cancel();
    super.dispose();
  }
}
