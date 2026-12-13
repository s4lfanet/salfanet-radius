import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

double _contrast(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la > lb ? la : lb;
  final lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

/// Audit kontras terukur untuk token bersama (lima role, terang dan gelap).
/// Melengkapi premium_components_test.dart: di sini pasangan yang dipakai di
/// luar wadah bermerek (teks tombol, tautan, ikon, garis) dan lapisan surface.
///
/// Batas yang diketahui di mode terang (dicatat di docs/flutter-ui-refinement/09-regression-testing.md):
/// warna merek Admin/Pelanggan (#465FFF) sebagai TEKS di atas latar halaman
/// (4,39:1) dan wadah netral (4,30:1) sedikit di bawah 4,5:1. Karena itu teks
/// bermerek di mode terang hanya diuji pada kartu putih, sedangkan untuk
/// komponen non-teks (ikon, indikator) berlaku batas 3:1 di semua lapisan.
void main() {
  List<(String, ColorScheme)> schemes() => [
        for (final role in SalfanetRole.values)
          for (final b in Brightness.values) ('${role.name}/${b.name}', buildSalfanetColorScheme(role, b)),
      ];

  test('teks merek terbaca (4,5:1) di atas surface kartu, semua role dan mode', () {
    for (final (name, cs) in schemes()) {
      expect(_contrast(cs.primary, cs.surface), greaterThanOrEqualTo(4.5), reason: 'primary/surface $name');
    }
  });

  test('teks merek mode gelap terbaca di semua lapisan surface', () {
    for (final role in SalfanetRole.values) {
      final cs = buildSalfanetColorScheme(role, Brightness.dark);
      for (final (label, layer) in [
        ('surface', cs.surface),
        ('background', salfanetBackground(role, Brightness.dark)),
        ('container', cs.surfaceContainer),
        ('high', cs.surfaceContainerHigh),
        ('highest', cs.surfaceContainerHighest),
      ]) {
        expect(_contrast(cs.primary, layer), greaterThanOrEqualTo(4.5), reason: 'primary/$label ${role.name}/dark');
      }
    }
  });

  test('warna merek sebagai komponen non-teks lulus 3:1 di semua lapisan', () {
    for (final role in SalfanetRole.values) {
      for (final b in Brightness.values) {
        final cs = buildSalfanetColorScheme(role, b);
        for (final layer in [
          cs.surface,
          salfanetBackground(role, b),
          cs.surfaceContainer,
          cs.surfaceContainerHigh,
          cs.surfaceContainerHighest,
        ]) {
          expect(_contrast(cs.primary, layer), greaterThanOrEqualTo(3.0), reason: 'primary ${role.name}/${b.name}');
        }
      }
    }
  });

  test('teks semantik terbaca (4,5:1) di atas surface kartu dan latar halaman', () {
    for (final role in SalfanetRole.values) {
      for (final b in Brightness.values) {
        final cs = buildSalfanetColorScheme(role, b);
        final s = SemanticColors.of(b);
        for (final p in [s.success, s.warning, s.danger, s.info, s.neutral]) {
          expect(_contrast(p.fg, cs.surface), greaterThanOrEqualTo(4.5), reason: 'semantic/surface ${role.name}/${b.name}');
          expect(_contrast(p.fg, salfanetBackground(role, b)), greaterThanOrEqualTo(4.5), reason: 'semantic/background ${role.name}/${b.name}');
          expect(_contrast(p.fg, cs.surfaceContainerHighest), greaterThanOrEqualTo(3.0), reason: 'semantic/highest ${role.name}/${b.name}');
        }
      }
    }
  });

  test('teks sekunder (onSurfaceVariant) terbaca di semua lapisan', () {
    for (final role in SalfanetRole.values) {
      for (final b in Brightness.values) {
        final cs = buildSalfanetColorScheme(role, b);
        for (final layer in [cs.surface, salfanetBackground(role, b), cs.surfaceContainer, cs.surfaceContainerHigh]) {
          expect(_contrast(cs.onSurfaceVariant, layer), greaterThanOrEqualTo(4.5), reason: 'muted ${role.name}/${b.name}');
        }
      }
    }
  });

  test('garis dan batas kontrol (outline) lulus 3:1 terhadap surface dan latar', () {
    for (final role in SalfanetRole.values) {
      for (final b in Brightness.values) {
        final cs = buildSalfanetColorScheme(role, b);
        expect(_contrast(cs.outline, cs.surface), greaterThanOrEqualTo(3.0), reason: 'outline/surface ${role.name}/${b.name}');
        expect(_contrast(cs.outline, salfanetBackground(role, b)), greaterThanOrEqualTo(3.0), reason: 'outline/background ${role.name}/${b.name}');
      }
    }
  });
}
