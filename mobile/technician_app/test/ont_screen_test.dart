// Layar Tugas cabut ONT Teknisi: data utuh, kosong, dan galat server pada lebar sempit dan teks besar.
// Adapter HTTP palsu hanya dipakai di tes; ini membuktikan layar bisa dirender, bukan alur cabut ONT.
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:technician_app/core/api/api_client.dart';
import 'package:technician_app/core/theme/app_theme.dart';
import 'package:technician_app/features/ont/ont_screen.dart';

enum _Mode { data, empty, error }

class _FakeApi implements HttpClientAdapter {
  _Mode mode = _Mode.data;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    final body = switch (mode) {
      _Mode.data => {
          'tasks': [
            {'id': '1', 'customerName': 'Budi Santoso Wiryawan Kusumaningrat', 'username': 'budi.santoso.wiryawan', 'address': 'Perumahan Griya Melati Indah Blok C12 No. 7, Kelurahan Sukamaju Baru', 'phone': '081234567890'},
            {'id': '2', 'customerName': 'Siti', 'username': 'siti01', 'address': 'Jl. Mawar 3'},
          ]
        },
      _Mode.empty => {'tasks': []},
      _Mode.error => {'error': 'Gagal memuat tugas'},
    };
    return ResponseBody.fromString(jsonEncode(body), mode == _Mode.error ? 500 : 200, headers: {
      Headers.contentTypeHeader: ['application/json'],
    });
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  final api = _FakeApi();

  setUpAll(() async {
    final f = FontLoader('PlusJakartaSans')..addFont(rootBundle.load('assets/fonts/PlusJakartaSans-Variable.ttf'));
    await f.load();
    await initializeDateFormatting('id_ID');
    ApiClient.instance.initForTest(api);
  });

  for (final w in [320.0, 412.0]) {
    for (final s in [1.0, 2.0]) {
      for (final dark in [false, true]) {
        final tag = '${w.toInt()}dp skala $s ${dark ? 'gelap' : 'terang'}';

        Future<void> pump(WidgetTester t) async {
          t.view.physicalSize = Size(w, 900);
          t.view.devicePixelRatio = 1;
          addTearDown(t.view.reset);
          t.platformDispatcher.textScaleFactorTestValue = s;
          addTearDown(t.platformDispatcher.clearAllTestValues);
          await t.pumpWidget(MaterialApp(theme: dark ? AppTheme.dark : AppTheme.light, home: const OntScreen()));
          await t.pumpAndSettle();
        }

        testWidgets('tugas cabut ONT dengan data utuh, $tag', (t) async {
          api.mode = _Mode.data;
          await pump(t);
          expect(find.text('Siti'), findsOneWidget);
          expect(find.text('Sudah dicabut'), findsWidgets);
          expect(t.takeException(), isNull);
        });

        testWidgets('tugas cabut ONT kosong menampilkan pesan, $tag', (t) async {
          api.mode = _Mode.empty;
          await pump(t);
          expect(find.text('Tidak ada tugas.'), findsOneWidget);
          expect(t.takeException(), isNull);
        });

        testWidgets('tugas cabut ONT galat server menampilkan pesan, bukan layar kosong, $tag', (t) async {
          api.mode = _Mode.error;
          await pump(t);
          expect(find.text('Tidak ada tugas.'), findsNothing);
          expect(find.textContaining('Gagal memuat tugas'), findsWidgets);
          expect(t.takeException(), isNull);
        });
      }
    }
  }
}
