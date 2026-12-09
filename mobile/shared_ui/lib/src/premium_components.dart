import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'design_tokens.dart';
import 'tokens.dart';

/// Angka besar: tabular agar rupiah sejajar, mengecil (bukan terpotong)
/// bila nominal panjang.
class _Figure extends StatelessWidget {
  const _Figure(this.text, {required this.size, required this.color});
  final String text;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: Alignment.centerLeft,
      child: Text(
        text,
        maxLines: 1,
        style: TextStyle(
          fontSize: size,
          fontWeight: FontWeight.w800,
          height: 1.1,
          color: color,
          fontFeatures: const [FontFeature.tabularFigures()],
        ),
      ),
    );
  }
}

/// Teks yang bertukar dengan fade + geser kecil ketika nilainya berubah.
/// Tidak beranimasi saat pertama tampil, dan mati bila reduced motion aktif.
class AnimatedValueText extends StatelessWidget {
  const AnimatedValueText(this.value, {super.key, required this.builder});
  final String value;
  final Widget Function(String value) builder;

  @override
  Widget build(BuildContext context) {
    return AnimatedSwitcher(
      duration: AppMotion.safe(context, AppMotion.standard),
      switchInCurve: Curves.easeOutCubic,
      transitionBuilder: (child, anim) => FadeTransition(
        opacity: anim,
        child: SlideTransition(
          position: Tween(begin: const Offset(0, 0.25), end: Offset.zero).animate(anim),
          child: child,
        ),
      ),
      layoutBuilder: (current, previous) => Stack(
        alignment: Alignment.centerLeft,
        children: [...previous, if (current != null) current],
      ),
      child: KeyedSubtree(key: ValueKey(value), child: builder(value)),
    );
  }
}

/// Masuk sekali (fade + geser kecil) saat widget pertama dibuat, dengan jeda
/// bertahap untuk daftar. Rebuild tidak mengulang animasi.
class FadeSlideIn extends StatefulWidget {
  const FadeSlideIn({super.key, required this.child, this.delay = Duration.zero});
  final Widget child;
  final Duration delay;

  @override
  State<FadeSlideIn> createState() => _FadeSlideInState();
}

class _FadeSlideInState extends State<FadeSlideIn> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: AppMotion.entrance);
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (AppMotion.reduced(context)) {
      _c.value = 1;
      return;
    }
    if (widget.delay == Duration.zero) {
      _c.forward();
    } else {
      Future<void>.delayed(widget.delay, () {
        if (mounted) _c.forward();
      });
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final curved = CurvedAnimation(parent: _c, curve: Curves.easeOutCubic);
    return FadeTransition(
      opacity: curved,
      child: SlideTransition(
        position: Tween(begin: const Offset(0, 0.04), end: Offset.zero).animate(curved),
        child: widget.child,
      ),
    );
  }
}

/// Efek tekan: mengecil sedikit dan memberi umpan balik getar ringan.
class _Pressable extends StatefulWidget {
  const _Pressable({required this.onTap, required this.borderRadius, required this.child, this.semanticLabel});
  final VoidCallback? onTap;
  final BorderRadius borderRadius;
  final Widget child;
  final String? semanticLabel;

  @override
  State<_Pressable> createState() => _PressableState();
}

class _PressableState extends State<_Pressable> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onTap != null;
    return Semantics(
      button: enabled,
      label: widget.semanticLabel,
      child: AnimatedScale(
        scale: _down && !AppMotion.reduced(context) ? 0.97 : 1,
        duration: AppMotion.safe(context, AppMotion.press),
        child: Material(
          color: Colors.transparent,
          borderRadius: widget.borderRadius,
          child: InkWell(
            borderRadius: widget.borderRadius,
            onHighlightChanged: (v) => setState(() => _down = v),
            onTap: enabled
                ? () {
                    HapticFeedback.selectionClick();
                    widget.onTap!();
                  }
                : null,
            child: widget.child,
          ),
        ),
      ),
    );
  }
}

/// Kartu utama dashboard: isi merek dua nada (bukan gradien di semua kartu).
/// Satu per layar.
class HeroCard extends StatelessWidget {
  const HeroCard({
    super.key,
    required this.title,
    required this.value,
    this.caption,
    this.leading,
    this.trailing,
    this.footer,
    this.onTap,
  });

  final String title;
  final String value;
  final String? caption;
  final Widget? leading;
  final Widget? trailing;
  final Widget? footer;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final brand = context.salfanetBrand;
    final fg = brand.heroForeground;
    final radius = BorderRadius.circular(20);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: radius,
        gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [brand.heroStart, brand.heroEnd]),
      ),
      child: _Pressable(
        onTap: onTap,
        borderRadius: radius,
        semanticLabel: '$title $value',
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  if (leading != null) ...[leading!, const SizedBox(width: 10)],
                  Expanded(
                    child: Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: fg)),
                  ),
                  if (trailing != null) trailing!,
                ],
              ),
              const SizedBox(height: 8),
              AnimatedValueText(value, builder: (v) => _Figure(v, size: 30, color: fg)),
              if (caption != null) ...[
                const SizedBox(height: 4),
                Text(caption!, style: TextStyle(fontSize: 12, color: fg.withValues(alpha: 0.9))),
              ],
              if (footer != null) ...[const SizedBox(height: 12), footer!],
            ],
          ),
        ),
      ),
    );
  }
}

/// Kartu statistik berlatar tinted sesuai makna semantik.
class ColoredStatCard extends StatelessWidget {
  const ColoredStatCard({
    super.key,
    required this.label,
    required this.value,
    required this.icon,
    this.tone = StatTone.info,
    this.caption,
    this.onTap,
    this.compact = false,
  });

  /// Tata letak mendatar (ikon di kiri, angka dan label di kanan) untuk layar yang butuh kartu pendek.
  final bool compact;
  final String label;
  final String value;
  final IconData icon;
  final StatTone tone;
  final String? caption;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final p = tone.pair(context);
    final radius = BorderRadius.circular(16);
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [p.container, Color.lerp(p.container, p.fg, 0.16)!]),
        borderRadius: radius,
        border: Border.all(color: p.fg.withValues(alpha: 0.28)),
      ),
      child: _Pressable(
        onTap: onTap,
        borderRadius: radius,
        semanticLabel: '$label $value',
        child: Padding(
          padding: compact ? const EdgeInsets.symmetric(horizontal: 10, vertical: 9) : const EdgeInsets.all(12),
          child: compact
              ? Row(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: BoxDecoration(color: p.fg, borderRadius: BorderRadius.circular(11)),
                      child: Icon(icon, size: 19, color: p.container),
                    ),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          AnimatedValueText(value, builder: (v) => _Figure(v, size: 19, color: p.onContainer)),
                          Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11.5, height: 1.15, fontWeight: FontWeight.w600, color: p.onContainer)),
                        ],
                      ),
                    ),
                  ],
                )
              : Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 30,
                height: 30,
                decoration: BoxDecoration(color: p.fg, borderRadius: BorderRadius.circular(10)),
                child: Icon(icon, size: 18, color: p.container),
              ),
              const SizedBox(height: 10),
              AnimatedValueText(value, builder: (v) => _Figure(v, size: 20, color: p.onContainer)),
              const SizedBox(height: 2),
              Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: p.onContainer)),
              if (caption != null) Text(caption!, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11, color: p.onContainer.withValues(alpha: 0.85))),
            ],
          ),
        ),
      ),
    );
  }
}

/// Warna kartu statistik: makna, bukan hex.
enum StatTone {
  success,
  warning,
  danger,
  info,
  neutral;

  SemanticPair pair(BuildContext context) {
    final s = context.semanticColors;
    return switch (this) {
      StatTone.success => s.success,
      StatTone.warning => s.warning,
      StatTone.danger => s.danger,
      StatTone.info => s.info,
      StatTone.neutral => s.neutral,
    };
  }
}

/// Kartu progres (mis. progres penagihan): bilah beranimasi, angka dan teks jelas.
class ProgressCard extends StatelessWidget {
  const ProgressCard({super.key, required this.title, required this.progress, required this.valueText, this.caption, this.tone = StatTone.success});
  final String title;

  /// 0..1; di luar rentang dipotong.
  final double progress;
  final String valueText;
  final String? caption;
  final StatTone tone;

  @override
  Widget build(BuildContext context) {
    final p = tone.pair(context);
    final cs = Theme.of(context).colorScheme;
    final v = progress.isNaN ? 0.0 : progress.clamp(0.0, 1.0);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Expanded(child: Text(title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700))),
                Text(valueText, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: p.fg)),
              ],
            ),
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(999),
              child: TweenAnimationBuilder<double>(
                tween: Tween(begin: 0, end: v),
                duration: AppMotion.safe(context, AppMotion.page),
                curve: Curves.easeOutCubic,
                builder: (context, value, _) => LinearProgressIndicator(
                  value: value,
                  minHeight: 10,
                  backgroundColor: p.container,
                  valueColor: AlwaysStoppedAnimation(p.fg),
                ),
              ),
            ),
            if (caption != null) ...[
              const SizedBox(height: 8),
              Text(caption!, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
            ],
          ],
        ),
      ),
    );
  }
}

/// Tombol aksi cepat: kapsul ikon berwarna + label. Target sentuh >= 48dp.
class QuickActionTile extends StatelessWidget {
  const QuickActionTile({super.key, required this.icon, required this.label, required this.onTap, this.tone = StatTone.info, this.badge});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final StatTone tone;
  final String? badge;

  @override
  Widget build(BuildContext context) {
    final p = tone.pair(context);
    return _Pressable(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      semanticLabel: label,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Badge(
                isLabelVisible: badge != null,
                label: badge == null ? null : Text(badge!),
                child: Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [p.fg, Color.lerp(p.fg, p.onContainer, 0.35)!]),
                    borderRadius: BorderRadius.circular(15),
                    boxShadow: [BoxShadow(color: p.fg.withValues(alpha: 0.28), blurRadius: 8, offset: const Offset(0, 3))],
                  ),
                  child: Icon(icon, color: p.container, size: 25),
                ),
              ),
              const SizedBox(height: 6),
              Text(label, maxLines: 2, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600)),
            ],
          ),
        ),
      ),
    );
  }
}

/// Status: wadah semantik + teks (dan ikon opsional), tidak hanya warna.
class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.label, this.tone = StatTone.neutral, this.icon});
  final String label;
  final StatTone tone;
  final IconData? icon;

  /// Dari teks status umum (active, paid, pending, ...).
  factory StatusChip.fromStatus(BuildContext context, String status, {required String label, IconData? icon}) {
    final s = context.semanticColors;
    final pair = s.forStatus(status);
    final tone = identical(pair, s.success)
        ? StatTone.success
        : identical(pair, s.warning)
            ? StatTone.warning
            : identical(pair, s.danger)
                ? StatTone.danger
                : identical(pair, s.info)
                    ? StatTone.info
                    : StatTone.neutral;
    return StatusChip(label: label, tone: tone, icon: icon);
  }

  @override
  Widget build(BuildContext context) {
    final p = tone.pair(context);
    return DecoratedBox(
      decoration: BoxDecoration(color: p.container, borderRadius: BorderRadius.circular(999)),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[Icon(icon, size: 13, color: p.onContainer), const SizedBox(width: 4)],
            Flexible(
              child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: p.onContainer)),
            ),
          ],
        ),
      ),
    );
  }
}


/// Latar halaman berwarna: wash gradien role di bagian atas layar, di bawah
/// konten. Dekoratif saja (tidak menerima sentuhan, tidak masuk semantics).
class PremiumBackdrop extends StatelessWidget {
  const PremiumBackdrop({super.key, required this.child, this.height = 300});
  final Widget child;
  final double height;

  @override
  Widget build(BuildContext context) {
    final b = context.salfanetBrand;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Stack(
      children: [
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: height,
          child: IgnorePointer(
            child: ExcludeSemantics(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [b.heroStart.withValues(alpha: dark ? 0.34 : 0.20), b.heroEnd.withValues(alpha: 0)],
                  ),
                ),
              ),
            ),
          ),
        ),
        Positioned.fill(child: child),
      ],
    );
  }
}
