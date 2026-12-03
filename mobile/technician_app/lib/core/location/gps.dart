import 'dart:async';

import 'package:geolocator/geolocator.dart';

import '../api/api_client.dart';

/// One GPS fix, asking for the location permission when it has not been given yet.
/// Throws an [ApiException] with a message the technician can act on.
Future<Position> readPosition() async {
  if (!await Geolocator.isLocationServiceEnabled()) {
    throw ApiException('GPS mati. Aktifkan lokasi lalu coba lagi.');
  }
  var perm = await Geolocator.checkPermission();
  if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
  if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
    throw ApiException('Izin lokasi ditolak. Aktifkan di pengaturan aplikasi.');
  }
  try {
    return await Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 25)),
    );
  } on TimeoutException {
    throw ApiException('Lokasi belum terbaca. Coba di tempat terbuka.');
  }
}
