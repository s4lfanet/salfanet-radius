import 'package:flutter/widgets.dart';

import 'tokens.dart';

/// Memusatkan [child] dan membatasi lebarnya di layar lebar, tanpa mengubah
/// apa pun di ponsel.
class ResponsiveContainer extends StatelessWidget {
  const ResponsiveContainer({super.key, required this.child, this.maxWidth = AppSizes.contentMaxWidth});

  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(constraints: BoxConstraints(maxWidth: maxWidth), child: child),
    );
  }
}
