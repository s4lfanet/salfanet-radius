import 'package:flutter/material.dart';

import 'tokens.dart';

/// Kerangka tab utama. Ponsel: NavigationBar di bawah. Tablet (>= 840dp):
/// NavigationRail di sisi, sehingga konten tidak ikut melebar.
Widget adaptiveNavScaffold({
  required BuildContext context,
  required Widget body,
  required int index,
  required ValueChanged<int> onSelected,
  required List<NavigationDestination> destinations,
}) {
  final scheme = Theme.of(context).colorScheme;
  if (WindowSize.of(context) != WindowSize.expanded) {
    return Scaffold(
      body: body,
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(border: Border(top: BorderSide(color: scheme.outlineVariant))),
        child: NavigationBar(
          height: 64,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          animationDuration: AppMotion.safe(context, AppMotion.standard),
          selectedIndex: index,
          onDestinationSelected: onSelected,
          destinations: destinations,
        ),
      ),
    );
  }
  return Scaffold(
    body: Row(
      children: [
        NavigationRail(
          selectedIndex: index,
          onDestinationSelected: onSelected,
          labelType: NavigationRailLabelType.all,
          destinations: [
            for (final d in destinations)
              NavigationRailDestination(icon: d.icon, selectedIcon: d.selectedIcon, label: Text(d.label)),
          ],
        ),
        VerticalDivider(width: 1, color: scheme.outlineVariant),
        Expanded(child: body),
      ],
    ),
  );
}
