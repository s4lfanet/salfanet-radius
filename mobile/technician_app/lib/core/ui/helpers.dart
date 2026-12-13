import 'package:salfanet_shared_ui/salfanet_shared_ui.dart' show StatusChip, StatTone;
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../theme/app_theme.dart';

/// Text for a JSON value, or [fallback] when it is missing or blank.
String str(dynamic v, [String fallback = '-']) {
  final t = v?.toString();
  return (t == null || t.isEmpty || t == 'null') ? fallback : t;
}

/// A JSON list of objects as typed maps. Anything else gives an empty list.
List<Map<String, dynamic>> maps(dynamic v) =>
    v is List ? v.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : <Map<String, dynamic>>[];

/// 08123 -> 62812 for wa.me links.
String waNumber(String phone) {
  final d = phone.replaceAll(RegExp(r'[^0-9]'), '');
  if (d.startsWith('0')) return '62${d.substring(1)}';
  return d;
}

String rupiah(num v) {
  final s = v.round().abs().toString();
  final b = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write('.');
    b.write(s[i]);
  }
  return 'Rp ${v < 0 ? '-' : ''}$b';
}

Future<void> openLink(BuildContext context, Uri uri) async {
  var ok = false;
  try {
    ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {}
  if (!ok && context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Tidak ada aplikasi yang bisa membuka ini.')));
  }
}

/// A small coloured label, e.g. a status. Legacy Material colours are mapped
/// to the theme's semantic tones so dark mode keeps enough contrast.
class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.color});
  final String text;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final raw = color;
    final StatTone? t = raw == null
        ? StatTone.info
        : raw == Colors.green
            ? StatTone.success
            : raw == Colors.red
                ? StatTone.danger
                : raw == Colors.orange
                    ? StatTone.warning
                    : raw == Colors.grey
                        ? StatTone.neutral
                        : raw == Colors.blue
                            ? StatTone.info
                            : null;
    if (t != null) return StatusChip(label: text, tone: t);
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(color: raw!.withValues(alpha: dark ? 0.18 : 0.10), borderRadius: BorderRadius.circular(AppTheme.radiusPill)),
      child: Text(text, style: TextStyle(color: raw, fontSize: 11.5, fontWeight: FontWeight.w700)),
    );
  }
}
