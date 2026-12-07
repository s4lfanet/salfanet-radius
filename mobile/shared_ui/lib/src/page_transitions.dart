import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
import 'package:flutter/material.dart';

import 'tokens.dart';

/// Transisi halaman fade-through: halaman lama memudar cepat, halaman baru
/// muncul dengan fade dan geser kecil (8 dp). Selesai sekitar 250 ms dalam
/// durasi rute bawaan. Gestur kembali sistem Android tidak diubah, dan
/// reduced motion membuat halaman langsung tampil.
class SalfanetPageTransitionsBuilder extends PageTransitionsBuilder {
  const SalfanetPageTransitionsBuilder();

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    if (AppMotion.reduced(context)) return child;
    final enter = CurvedAnimation(parent: animation, curve: const Interval(0.0, 0.85, curve: Curves.easeOutCubic));
    final exit = CurvedAnimation(parent: secondaryAnimation, curve: const Interval(0.0, 0.5, curve: Curves.easeIn));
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
