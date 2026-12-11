import 'package:flutter/material.dart';

/// Ikon dalam ubin berwarna solid (tanpa gradien dan bayangan, sesuai AGENTS.md). Warna dikirim pemanggil sehingga tiap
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
        color: color,
        borderRadius: BorderRadius.circular(size * 0.3),
      ),
      child: Icon(icon, color: onColor, size: size * 0.52),
    );
  }
}
