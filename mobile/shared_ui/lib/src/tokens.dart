import 'package:flutter/widgets.dart';

/// Ukuran jendela menurut Material 3 (lebar, dp).
enum WindowSize {
  /// Kurang dari 600dp: ponsel potret.
  compact,

  /// 600–839dp: ponsel lipat, tablet kecil, ponsel lanskap.
  medium,

  /// 840dp atau lebih: tablet.
  expanded;

  static WindowSize fromWidth(double width) {
    if (width >= Breakpoints.expanded) return WindowSize.expanded;
    if (width >= Breakpoints.medium) return WindowSize.medium;
    return WindowSize.compact;
  }

  static WindowSize of(BuildContext context) => fromWidth(MediaQuery.sizeOf(context).width);
}

/// Titik pisah layout responsif.
abstract final class Breakpoints {
  static const double medium = 600;
  static const double expanded = 840;
}

/// Ukuran baku yang dipakai bersama.
abstract final class AppSizes {
  /// Target sentuh minimum (Material / WCAG).
  static const double minTouchTarget = 48;

  /// Lebar maksimum konten daftar/form agar tetap terbaca di tablet.
  static const double contentMaxWidth = 760;

  /// Lebar panel daftar pada layout master-detail.
  static const double masterPaneWidth = 380;
}

/// Durasi animasi baku. Semua gerak non-esensial wajib menghormati
/// [AppMotion.reduced].
abstract final class AppMotion {
  static const Duration feedback = Duration(milliseconds: 150);
  static const Duration standard = Duration(milliseconds: 250);
  static const Duration page = Duration(milliseconds: 300);
  /// Masuknya menu: fade + geser kecil, total tidak lebih dari ~320 ms.
  static const Duration entrance = Duration(milliseconds: 260);

  /// Efek tekan pada tile menu.
  static const Duration press = Duration(milliseconds: 120);
  static const Duration skeletonPulse = Duration(milliseconds: 1100);

  /// True bila sistem meminta animasi dikurangi.
  static bool reduced(BuildContext context) => MediaQuery.maybeOf(context)?.disableAnimations ?? false;

  /// Durasi yang aman: nol bila reduced motion aktif.
  static Duration safe(BuildContext context, Duration d) => reduced(context) ? Duration.zero : d;
}
