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
/// Teks bermerek di mode terang memakai `textLight` (satu nada lebih tua dari
/// warna isi `light`), jadi lulus 4,5:1 di atas latar halaman, kartu, dan semua
/// lapisan wadah. Tangga surface mode gelap diturunkan dari surface tiap role,
/// sehingga latar, wadah, dan tulisan satu rona.
void main() {
  List<(String, ColorScheme)> schemes() => [
        for (final role in SalfanetRole.values)
          for (final b in Brightness.values) ('${role.name}/${b.name}', buildSalfanetColorScheme(role, b)),
      ];

  test('teks merek terbaca (4,5:1) di atas semua lapisan surface, semua role dan mode', () {
    for (final role in SalfanetRole.values) {
      for (final b in Brightness.values) {
        final cs = buildSalfanetColorScheme(role, b);
        for (final (label, layer) in [
          ('surface', cs.surface),
          ('background', salfanetBackground(role, b)),
          ('low', cs.surfaceContainerLow),
          ('container', cs.surfaceContainer),
          ('high', cs.surfaceContainerHigh),
          ('highest', cs.surfaceContainerHighest),
        ]) {
          expect(_contrast(cs.primary, layer), greaterThanOrEqualTo(4.5), reason: 'primary/$label ${role.name}/${b.name}');
        }
      }
    }
  });

  test('teks putih di atas isi merek (hero, tombol) tetap >= 4,5:1', () {
    for (final role in SalfanetRole.values) {
      final t = RoleColorTokens.of(role);
      expect(_contrast(Colors.white, t.light), greaterThanOrEqualTo(4.5), reason: 'putih/light ${role.name}');
      expect(_contrast(Colors.white, t.textLight), greaterThanOrEqualTo(4.5), reason: 'putih/textLight ${role.name}');
    }
  });

  test('teks utama dan sekunder mode gelap terbaca di semua lapisan tiap role', () {
    for (final role in SalfanetRole.values) {
      final cs = buildSalfanetColorScheme(role, Brightness.dark);
      for (final layer in [
        salfanetBackground(role, Brightness.dark),
        cs.surface,
        cs.surfaceContainerLow,
        cs.surfaceContainer,
        cs.surfaceContainerHigh,
        cs.surfaceContainerHighest,
      ]) {
        expect(_contrast(cs.onSurface, layer), greaterThanOrEqualTo(7.0), reason: 'onSurface ${role.name}');
        expect(_contrast(cs.onSurfaceVariant, layer), greaterThanOrEqualTo(4.5), reason: 'onSurfaceVariant ${role.name}');
      }
    }
  });

  test('tangga surface gelap satu rona dengan surface role dan makin terang', () {
    for (final role in SalfanetRole.values) {
      final t = RoleColorTokens.of(role);
      final steps = [t.darkBackground, t.darkSurface, t.darkContainer, t.darkHigh, t.darkHighest];
      for (var i = 1; i < steps.length; i++) {
        expect(steps[i].computeLuminance(), greaterThan(steps[i - 1].computeLuminance()), reason: 'urutan ${role.name} #$i');
      }
      final base = HSLColor.fromColor(t.darkSurface);
      for (final c in [t.darkLow, t.darkContainer, t.darkHigh, t.darkHighest, t.darkBorder]) {
        final hsl = HSLColor.fromColor(c);
        var diff = (hsl.hue - base.hue).abs();
        if (diff > 180) diff = 360 - diff;
        expect(diff, lessThanOrEqualTo(12), reason: 'rona ${role.name}');
      }
      expect(_contrast(t.darkBorderStrong, t.darkSurface), greaterThanOrEqualTo(3.0), reason: 'tepi kontrol ${role.name}');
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
