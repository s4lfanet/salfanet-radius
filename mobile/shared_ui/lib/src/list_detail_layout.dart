import 'package:flutter/material.dart';

import 'tokens.dart';

/// Master-detail untuk tablet. Di lebar >= 840dp: daftar di kiri dan detail
/// di kanan. Di bawah itu hanya [master] yang tampil; pemanggil tetap
/// membuka detail lewat Navigator seperti biasa.
class ListDetailLayout extends StatelessWidget {
  const ListDetailLayout({
    super.key,
    required this.master,
    required this.detail,
    this.placeholder,
    this.masterWidth = AppSizes.masterPaneWidth,
  });

  final Widget master;

  /// Detail terpilih; null berarti belum ada pilihan.
  final Widget? detail;

  /// Tampil di panel kanan saat [detail] null.
  final Widget? placeholder;
  final double masterWidth;

  /// Apakah layar cukup lebar untuk dua panel.
  static bool isTwoPane(BuildContext context) => WindowSize.of(context) == WindowSize.expanded;

  @override
  Widget build(BuildContext context) {
    if (!isTwoPane(context)) return master;
    final scheme = Theme.of(context).colorScheme;
    return Row(
      children: [
        SizedBox(width: masterWidth, child: master),
        VerticalDivider(width: 1, color: scheme.outlineVariant),
        Expanded(child: detail ?? placeholder ?? const SizedBox.shrink()),
      ],
    );
  }
}
