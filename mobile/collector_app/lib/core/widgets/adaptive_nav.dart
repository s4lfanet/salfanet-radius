import 'package:flutter/material.dart';

/// Tablet / landscape: tabs move to a side rail so content is not stretched.
Widget adaptiveNavScaffold({
  required BuildContext context,
  required Widget body,
  required int index,
  required ValueChanged<int> onSelected,
  required List<NavigationDestination> destinations,
}) {
  final wide = MediaQuery.sizeOf(context).width >= 840;
  if (!wide) {
    return Scaffold(
      body: body,
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(border: Border(top: BorderSide(color: Theme.of(context).colorScheme.outlineVariant))),
        child: NavigationBar(
          height: 64,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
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
        VerticalDivider(width: 1, color: Theme.of(context).colorScheme.outlineVariant),
        Expanded(child: body),
      ],
    ),
  );
}
