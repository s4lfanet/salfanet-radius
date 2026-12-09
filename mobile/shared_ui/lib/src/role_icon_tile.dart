import 'package:flutter/material.dart';

/// Ikon dalam kotak berwarna lembut. Warna dikirim pemanggil sehingga tiap
/// role tetap memakai palet merek masing-masing.
class RoleIconTile extends StatelessWidget {
  const RoleIconTile({super.key, required this.icon, required this.color, this.size = 42});
  final IconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: color.withValues(alpha: Theme.of(context).brightness == Brightness.dark ? 0.22 : 0.14),
        borderRadius: BorderRadius.circular(size * 0.3),
      ),
      child: Icon(icon, color: color, size: size * 0.5),
    );
  }
}
