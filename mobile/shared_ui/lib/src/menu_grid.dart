import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'role_icon_tile.dart';
import 'tokens.dart';

/// Jumlah kolom menu menurut lebar yang tersedia dan ukuran teks.
///
/// 2 kolom pada layar sempit atau teks besar, 3 pada ponsel biasa, lalu 4–6
/// pada tablet. Murni fungsi, supaya mudah diuji.
int menuColumnsFor(double width, double textScale) {
  // [width] is the grid's own width (page padding already taken off): a 360 dp phone gives
  // about 328 dp, which fits three tiles; only below 300 dp do labels need two columns.
  if (textScale >= 1.3 || width < 300) return 2;
  if (width < Breakpoints.medium) return 3;
  if (width < Breakpoints.expanded) return 4;
  if (width < 1100) return 5;
  return 6;
}

/// Satu menu: ikon, label (boleh 3 baris, tidak dipotong), dan aksi.
/// Tingginya mengikuti isi sehingga tidak overflow pada teks besar.
class MenuTile extends StatefulWidget {
  const MenuTile({
    super.key,
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
    this.hint,
    this.badge,
  });

  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;

  /// Penjelasan singkat, dibacakan pembaca layar dan tampil sebagai tooltip.
  final String? hint;

  /// Penanda kecil di pojok ikon (mis. jumlah baru).
  final String? badge;

  @override
  State<MenuTile> createState() => _MenuTileState();
}

class _MenuTileState extends State<MenuTile> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final reduced = AppMotion.reduced(context);
    final tile = AnimatedScale(
      scale: _down && !reduced ? 0.97 : 1,
      duration: AppMotion.press,
      curve: Curves.easeOut,
      child: Material(
        color: scheme.surfaceContainerLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: scheme.outlineVariant.withValues(alpha: 0.6)),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () {
            HapticFeedback.selectionClick();
            widget.onTap();
          },
          onHighlightChanged: (v) => setState(() => _down = v),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget + 56),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
              // Top-aligned so the icons in one row stay on one line when a neighbour's
              // label wraps to two or three lines.
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.start,
                children: [
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      RoleIconTile(icon: widget.icon, color: widget.color, size: 44),
                      if (widget.badge != null)
                        Positioned(
                          right: -6,
                          top: -6,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                            decoration: BoxDecoration(color: scheme.error, borderRadius: BorderRadius.circular(10)),
                            child: Text(widget.badge!, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: scheme.onError)),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    widget.label,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600, height: 1.2),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    return Semantics(
      button: true,
      label: widget.label,
      hint: widget.hint,
      excludeSemantics: true,
      onTap: widget.onTap,
      child: widget.hint == null ? tile : Tooltip(message: widget.hint!, child: tile),
    );
  }
}

/// Judul kelompok menu.
class MenuSection extends StatelessWidget {
  const MenuSection({super.key, required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 2, top: 20, bottom: 10),
      child: Semantics(
        header: true,
        child: Text(
          title,
          style: Theme.of(context).textTheme.titleSmall?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant, fontWeight: FontWeight.w700),
        ),
      ),
    );
  }
}

/// Kisi menu responsif. Memakai lebar yang tersedia (bukan nama perangkat),
/// baris disamakan tingginya, dan tile masuk bertahap (fade + geser 8 dp)
/// tanpa menunda sentuhan. Reduced motion: langsung tampil.
class MenuGrid extends StatefulWidget {
  const MenuGrid({super.key, required this.children, this.spacing = 12});
  final List<Widget> children;
  final double spacing;

  @override
  State<MenuGrid> createState() => _MenuGridState();
}

class _MenuGridState extends State<MenuGrid> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 320));
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (AppMotion.reduced(context)) {
      _c.value = 1;
    } else {
      _c.forward();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  Widget _animated(int i, Widget child) {
    final n = widget.children.length;
    // Tile terakhir selesai tepat di akhir controller; selisih antar tile kecil.
    final step = n <= 1 ? 0.0 : 0.35 / (n - 1);
    final begin = step * i;
    final curve = CurvedAnimation(parent: _c, curve: Interval(begin, begin + 0.65, curve: Curves.easeOutCubic));
    return FadeTransition(
      opacity: curve,
      child: SlideTransition(
        position: Tween<Offset>(begin: const Offset(0, 0.08), end: Offset.zero).animate(curve),
        child: child,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final scale = MediaQuery.textScalerOf(context).scale(10) / 10;
    return LayoutBuilder(builder: (context, box) {
      final cols = menuColumnsFor(box.maxWidth, scale);
      final rows = <Widget>[];
      for (var start = 0; start < widget.children.length; start += cols) {
        final end = (start + cols).clamp(0, widget.children.length);
        rows.add(IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = start; i < start + cols; i++) ...[
                if (i > start) SizedBox(width: widget.spacing),
                Expanded(child: i < end ? _animated(i, widget.children[i]) : const SizedBox.shrink()),
              ],
            ],
          ),
        ));
      }
      return Column(
        children: [
          for (var r = 0; r < rows.length; r++) ...[
            if (r > 0) SizedBox(height: widget.spacing),
            rows[r],
          ],
        ],
      );
    });
  }
}
