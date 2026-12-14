import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Kerangka halaman masuk untuk kelima APK: blok merek berwarna solid dengan
/// motif jaringan halus, logo operator, kalimat singkat yang bergantian
/// seperti di web, dan lembar formulir yang naik sekali saat halaman dibuka.
///
/// Warna datang dari pemanggil (identitas tiap role tetap utuh). Semua gerak
/// berhenti bila pengguna mematikan animasi di sistem.
class LoginShell extends StatefulWidget {
  const LoginShell({
    super.key,
    required this.background,
    required this.logo,
    required this.title,
    required this.appName,
    required this.taglines,
    required this.children,
    this.foreground = Colors.white,
    this.topAction,
    this.footer,
  });

  /// Warna merek role (solid, tanpa gradasi).
  final Color background;

  /// Warna teks di atas [background].
  final Color foreground;

  /// Logo operator atau tanda merek; ditaruh di ubin putih.
  final Widget logo;

  /// Nama operator.
  final String title;

  /// Nama aplikasi, mis. "Aplikasi Admin".
  final String appName;

  /// Kalimat pendek yang bergantian di bawah judul.
  final List<String> taglines;

  /// Isi lembar formulir.
  final List<Widget> children;

  /// Aksi kecil di pojok kanan atas blok merek.
  final Widget? topAction;

  /// Widget tambahan di bawah formulir, mis. tombol server.
  final Widget? footer;

  @override
  State<LoginShell> createState() => _LoginShellState();
}

class _LoginShellState extends State<LoginShell> {
  Timer? _timer;
  int _index = 0;
  bool _timerStarted = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final still = MediaQuery.disableAnimationsOf(context);
    if (still) {
      _timer?.cancel();
      _timer = null;
      _timerStarted = false;
    } else if (!_timerStarted && widget.taglines.length > 1) {
      _timerStarted = true;
      _timer = Timer.periodic(const Duration(seconds: 4), (_) {
        if (mounted) setState(() => _index = (_index + 1) % widget.taglines.length);
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final compact = MediaQuery.viewInsetsOf(context).bottom > 0;
    final still = MediaQuery.disableAnimationsOf(context);
    final fg = widget.foreground;
    final entrance = still ? Duration.zero : const Duration(milliseconds: 520);
    final tagline = widget.taglines.isEmpty ? null : widget.taglines[_index % widget.taglines.length];

    return Scaffold(
      backgroundColor: widget.background,
      body: Stack(
        children: [
          Positioned.fill(
            child: ExcludeSemantics(
              child: CustomPaint(painter: _NetworkMotifPainter(fg.withValues(alpha: 0.10))),
            ),
          ),
          SafeArea(
            bottom: false,
            child: Column(
              children: [
                if (widget.topAction != null) Align(alignment: Alignment.centerRight, child: widget.topAction),
                Padding(
                  padding: EdgeInsets.fromLTRB(28, compact ? 12 : (widget.topAction == null ? 36 : 8), 28, compact ? 16 : 28),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          TweenAnimationBuilder<double>(
                            tween: Tween(begin: 0.8, end: 1),
                            duration: entrance,
                            curve: Curves.easeOutCubic,
                            builder: (_, v, child) => Transform.scale(scale: v, child: Opacity(opacity: ((v - 0.8) / 0.2).clamp(0.0, 1.0), child: child)),
                            child: Container(
                              width: compact ? 48 : 60,
                              height: compact ? 48 : 60,
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18)),
                              child: widget.logo,
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  widget.title,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(color: fg, fontSize: 20, fontWeight: FontWeight.w800, height: 1.2),
                                ),
                                const SizedBox(height: 4),
                                Text(widget.appName, style: TextStyle(color: fg.withValues(alpha: 0.88), fontSize: 13, fontWeight: FontWeight.w500)),
                              ],
                            ),
                          ),
                        ],
                      ),
                      if (!compact && tagline != null) ...[
                        const SizedBox(height: 22),
                        ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 44),
                          child: AnimatedSwitcher(
                            duration: still ? Duration.zero : const Duration(milliseconds: 450),
                            transitionBuilder: (child, anim) => FadeTransition(
                              opacity: anim,
                              child: SlideTransition(position: Tween(begin: const Offset(0, 0.25), end: Offset.zero).animate(anim), child: child),
                            ),
                            layoutBuilder: (current, previous) => Stack(alignment: Alignment.topLeft, children: [...previous, if (current != null) current]),
                            child: Align(
                              key: ValueKey(tagline),
                              alignment: Alignment.topLeft,
                              child: Text(tagline, style: TextStyle(color: fg, fontSize: 17, fontWeight: FontWeight.w600, height: 1.3)),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                Expanded(
                  child: TweenAnimationBuilder<double>(
                    tween: Tween(begin: 0, end: 1),
                    duration: entrance,
                    curve: Curves.easeOutCubic,
                    builder: (_, v, child) => Transform.translate(offset: Offset(0, (1 - v) * 48), child: Opacity(opacity: v, child: child)),
                    child: Container(
                      width: double.infinity,
                      decoration: BoxDecoration(
                        color: theme.colorScheme.surface,
                        borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
                      ),
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.fromLTRB(28, 32, 28, 24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            ...widget.children,
                            if (widget.footer != null) ...[const SizedBox(height: 12), Center(child: widget.footer)],
                            const SizedBox(height: 16),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(Icons.lock_outline_rounded, size: 14, color: theme.colorScheme.onSurfaceVariant),
                                const SizedBox(width: 6),
                                Text('Koneksi terenkripsi', style: TextStyle(fontSize: 12, color: theme.colorScheme.onSurfaceVariant)),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Titik dan garis tipis seperti topologi jaringan, di pojok kanan atas.
/// Murni dekorasi: warna solid dengan alfa rendah, tanpa gradasi.
class _NetworkMotifPainter extends CustomPainter {
  _NetworkMotifPainter(this.color);
  final Color color;

  static const _nodes = <Offset>[
    Offset(0.62, 0.06),
    Offset(0.80, 0.03),
    Offset(0.94, 0.12),
    Offset(0.72, 0.17),
    Offset(0.88, 0.25),
    Offset(0.56, 0.27),
    Offset(0.98, 0.38),
  ];
  static const _links = <(int, int)>[(0, 1), (1, 2), (0, 3), (1, 3), (2, 4), (3, 4), (3, 5), (4, 6)];

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = math.min(size.height, 460.0);
    Offset p(int i) => Offset(_nodes[i].dx * w, _nodes[i].dy * h * 1.6);
    final line = Paint()
      ..color = color
      ..strokeWidth = 1.2
      ..style = PaintingStyle.stroke;
    for (final (a, b) in _links) {
      canvas.drawLine(p(a), p(b), line);
    }
    final dot = Paint()..color = color;
    for (var i = 0; i < _nodes.length; i++) {
      canvas.drawCircle(p(i), i.isEven ? 4.5 : 3, dot);
    }
    canvas.drawCircle(p(3), 16, line);
    canvas.drawCircle(p(4), 26, line);
  }

  @override
  bool shouldRepaint(_NetworkMotifPainter old) => old.color != color;
}
