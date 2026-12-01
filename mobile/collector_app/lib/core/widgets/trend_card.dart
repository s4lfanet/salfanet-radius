import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

const _bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/// Singkatan bulan dari `yyyy-MM`; teks lain dipotong 3 huruf.
String monthShort(String raw) {
  final m = RegExp(r'^\d{4}-(\d{2})$').firstMatch(raw);
  if (m != null) {
    final i = int.parse(m.group(1)!) - 1;
    if (i >= 0 && i < 12) return _bulan[i];
  }
  return raw.length > 3 ? raw.substring(0, 3) : raw;
}

/// Kartu tren sederhana: garis dengan area di bawahnya dan label per titik.
/// Hanya menggambar angka yang diberikan; tidak mengambil data sendiri.
class TrendCard extends StatelessWidget {
  const TrendCard({super.key, required this.title, required this.subtitle, required this.labels, required this.values, this.color});

  final String title;
  final String subtitle;
  final List<String> labels;
  final List<double> values;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = color ?? context.colors.primary;
    final muted = context.colors.onSurfaceVariant;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Gap.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text(subtitle, style: TextStyle(fontSize: 12, color: muted)),
            const SizedBox(height: Gap.md),
            SizedBox(
              height: 96,
              width: double.infinity,
              child: Semantics(
                label: 'Grafik $title',
                child: CustomPaint(painter: _TrendPainter(values: values, color: c, grid: context.colors.outlineVariant)),
              ),
            ),
            const SizedBox(height: Gap.xs),
            Row(
              children: [
                for (final l in labels)
                  Expanded(child: Text(l, textAlign: TextAlign.center, maxLines: 1, style: TextStyle(fontSize: 11, color: muted))),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _TrendPainter extends CustomPainter {
  _TrendPainter({required this.values, required this.color, required this.grid});

  final List<double> values;
  final Color color;
  final Color grid;

  @override
  void paint(Canvas canvas, Size size) {
    final base = Paint()
      ..color = grid
      ..strokeWidth = 1;
    canvas.drawLine(Offset(0, size.height - 0.5), Offset(size.width, size.height - 0.5), base);
    final n = values.length;
    if (n == 0) return;
    final maxV = values.fold<double>(0, (a, b) => b > a ? b : a);
    const pad = 8.0;
    final usable = size.height - pad * 2;
    Offset pt(int i) {
      final x = (i + 0.5) / n * size.width;
      final y = maxV <= 0 ? size.height - pad : size.height - pad - (values[i] / maxV) * usable;
      return Offset(x, y);
    }

    final line = Path()..moveTo(pt(0).dx, pt(0).dy);
    for (var i = 1; i < n; i++) {
      line.lineTo(pt(i).dx, pt(i).dy);
    }
    final area = Path.from(line)
      ..lineTo(pt(n - 1).dx, size.height)
      ..lineTo(pt(0).dx, size.height)
      ..close();
    canvas.drawPath(
      area,
      Paint()
        ..shader = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [color.withValues(alpha: 0.28), color.withValues(alpha: 0.02)])
            .createShader(Offset.zero & size),
    );
    canvas.drawPath(
      line,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5
        ..strokeJoin = StrokeJoin.round
        ..strokeCap = StrokeCap.round,
    );
    final dot = Paint()..color = color;
    for (var i = 0; i < n; i++) {
      canvas.drawCircle(pt(i), i == n - 1 ? 4 : 2.5, dot);
    }
  }

  @override
  bool shouldRepaint(_TrendPainter old) => old.values != values || old.color != color || old.grid != grid;
}
