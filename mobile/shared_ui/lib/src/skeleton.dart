import 'package:flutter/material.dart';

import 'tokens.dart';

/// Daftar placeholder yang berdenyut pelan selagi data dimuat. Diam bila
/// sistem meminta reduced motion. Warna mengikuti `ColorScheme.onSurface`.
class SkeletonList extends StatefulWidget {
  const SkeletonList({super.key, this.itemCount = 6, this.padding = const EdgeInsets.all(16)});

  final int itemCount;
  final EdgeInsetsGeometry padding;

  @override
  State<SkeletonList> createState() => _SkeletonListState();
}

class _SkeletonListState extends State<SkeletonList> with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(vsync: this, duration: AppMotion.skeletonPulse);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (AppMotion.reduced(context)) {
      _pulse.stop();
      _pulse.value = 0.5;
    } else if (!_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final base = Theme.of(context).colorScheme.onSurface;
    return Semantics(
      label: 'Memuat data',
      child: ExcludeSemantics(
        child: AnimatedBuilder(
          animation: _pulse,
          builder: (context, _) {
            final a = 0.05 + 0.05 * _pulse.value;
            return ListView.separated(
              physics: const NeverScrollableScrollPhysics(),
              padding: widget.padding,
              itemCount: widget.itemCount,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (_, __) => _SkeletonRow(base: base, alpha: a),
            );
          },
        ),
      ),
    );
  }
}

class _SkeletonRow extends StatelessWidget {
  const _SkeletonRow({required this.base, required this.alpha});
  final Color base;
  final double alpha;

  @override
  Widget build(BuildContext context) {
    Widget bar(double factor, double h) => FractionallySizedBox(
          widthFactor: factor,
          child: Container(height: h, decoration: BoxDecoration(color: base.withValues(alpha: alpha), borderRadius: BorderRadius.circular(6))),
        );
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: base.withValues(alpha: 0.03), borderRadius: BorderRadius.circular(16)),
      child: Row(
        children: [
          Container(width: 44, height: 44, decoration: BoxDecoration(color: base.withValues(alpha: alpha), borderRadius: BorderRadius.circular(13))),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [bar(0.6, 14), const SizedBox(height: 8), bar(0.9, 11)],
            ),
          ),
        ],
      ),
    );
  }
}
