import 'dart:math' as math;

import 'package:collector_app/core/theme/app_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

double _lum(Color c) {
  double ch(double v) => v <= 0.03928 ? v / 12.92 : math.pow((v + 0.055) / 1.055, 2.4).toDouble();
  return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}

double _contrast(Color a, Color b) {
  final la = _lum(a), lb = _lum(b);
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

void main() {
  for (final (name, theme) in [('terang', AppTheme.light), ('gelap', AppTheme.dark)]) {
    group('tema $name', () {
      test('Material 3 dengan font Plus Jakarta Sans', () {
        expect(theme.useMaterial3, isTrue);
        expect(theme.textTheme.bodyMedium?.fontFamily, contains('PlusJakartaSans'));
      });

      test('teks di atas warna primer minimal 4.5:1', () {
        final s = theme.colorScheme;
        expect(_contrast(s.primary, s.onPrimary), greaterThanOrEqualTo(4.5));
      });

      test('teks utama di atas latar minimal 4.5:1', () {
        final s = theme.colorScheme;
        expect(_contrast(s.surface, s.onSurface), greaterThanOrEqualTo(4.5));
      });

      test('bottom sheet dibatasi 640dp untuk tablet', () {
        expect(theme.bottomSheetTheme.constraints?.maxWidth, 640);
      });
    });
  }
}
