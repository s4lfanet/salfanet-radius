import 'package:flutter/material.dart';

/// Ikon dalam ubin solid bergradien (Premium Colorful). Warna dikirim pemanggil sehingga tiap
/// role tetap memakai palet merek masing-masing.
class RoleIconTile extends StatelessWidget {
  const RoleIconTile({super.key, required this.icon, required this.color, this.size = 42});
  final IconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final onColor = ThemeData.estimateBrightnessForColor(color) == Brightness.dark ? Colors.white : const Color(0xFF0B1120);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [color, Color.lerp(color, Colors.black, 0.22)!]),
        borderRadius: BorderRadius.circular(size * 0.3),
        boxShadow: [BoxShadow(color: color.withValues(alpha: 0.25), blurRadius: size * 0.2, offset: Offset(0, size * 0.07))],
      ),
      child: Icon(icon, color: onColor, size: size * 0.52),
    );
  }
}
