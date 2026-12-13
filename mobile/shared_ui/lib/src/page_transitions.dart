import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
import 'package:flutter/material.dart';

import 'tokens.dart';

/// Transisi halaman fade-through: halaman lama memudar lebih dulu, baru
/// halaman baru muncul dengan fade dan geser kecil (8 dp). Keduanya berurutan,
/// tidak bersamaan, supaya judul dan isi dua halaman tidak pernah terlihat
/// bertumpuk (dulu keduanya semi-transparan di waktu yang sama). Gestur kembali
/// sistem Android tidak diubah, dan reduced motion membuat halaman langsung tampil.
class SalfanetPageTransitionsBuilder extends PageTransitionsBuilder {
  const SalfanetPageTransitionsBuilder();

  /// Bagian awal transisi untuk halaman lama; halaman baru mulai tepat setelahnya.
  static const double _exitEnd = 0.3;

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    if (AppMotion.reduced(context)) return child;
    final enter = CurvedAnimation(parent: animation, curve: const Interval(_exitEnd, 1.0, curve: Curves.easeOutCubic));
    final exit = CurvedAnimation(parent: secondaryAnimation, curve: const Interval(0.0, _exitEnd, curve: Curves.easeIn));
    return FadeTransition(
      opacity: Tween<double>(begin: 1, end: 0).animate(exit),
      child: FadeTransition(
        opacity: enter,
        child: SlideTransition(
          position: Tween<Offset>(begin: const Offset(0, 0.03), end: Offset.zero).animate(enter),
          child: child,
        ),
      ),
    );
  }
}

/// Dipakai di `ThemeData.pageTransitionsTheme`. iOS tetap memakai transisi
/// Cupertino (gestur geser kembali bawaannya).
const salfanetPageTransitions = PageTransitionsTheme(builders: {
  TargetPlatform.android: SalfanetPageTransitionsBuilder(),
  TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
});
