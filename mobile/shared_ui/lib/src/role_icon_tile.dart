import 'package:flutter/material.dart';

/// Ikon berwarna di ubin bertint tipis. Warna dikirim pemanggil sehingga tiap
/// role tetap memakai palet merek masing-masing.
class RoleIconTile extends StatelessWidget {
  const RoleIconTile({super.key, required this.icon, required this.color, this.size = 42});
  final IconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final iconColor = dark ? Color.lerp(color, Colors.white, 0.45)! : color;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: color.withValues(alpha: dark ? 0.24 : 0.11),
        borderRadius: BorderRadius.circular(size * 0.3),
      ),
      child: Icon(icon, color: iconColor, size: size * 0.52),
    );
  }
}
