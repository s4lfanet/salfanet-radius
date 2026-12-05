import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

/// Kartu angka ringkas (KPI) dengan ikon berwarna. Simetris: tinggi sama
/// di semua kartu dan teks tidak pernah meluap pada layar sempit.
class StatCard extends StatelessWidget {
  const StatCard({super.key, required this.label, required this.value, required this.icon, this.tone = Tone.primary, this.onTap});
  final String label;
  final String value;
  final IconData icon;
  final Tone tone;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.tone(tone);
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Semantics(
      label: '$label: $value',
      button: onTap != null,
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(Gap.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(color: c.withValues(alpha: dark ? 0.18 : 0.10), borderRadius: BorderRadius.circular(12)),
                  child: Icon(icon, size: 20, color: c),
                ),
                const SizedBox(height: Gap.md),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(value, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, height: 1.1, color: c)),
                ),
                const SizedBox(height: 2),
                Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: context.colors.onSurfaceVariant)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Lencana status berwarna dari nilai status backend.
class StatusBadge extends StatelessWidget {
  const StatusBadge(this.status, {super.key, this.label});
  final String status;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final c = context.tone(statusTone(status));
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(color: c.withValues(alpha: dark ? 0.18 : 0.10), borderRadius: BorderRadius.circular(AppTheme.radiusPill)),
      child: Text(label ?? statusLabel(status), style: TextStyle(color: c, fontSize: 11.5, fontWeight: FontWeight.w700)),
    );
  }
}

/// Kartu tindakan cepat: ikon besar + judul, target sentuh penuh.
class QuickActionCard extends StatelessWidget {
  const QuickActionCard({super.key, required this.icon, required this.label, required this.onTap, this.tone = Tone.primary});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Tone tone;

  @override
  Widget build(BuildContext context) {
    final c = context.tone(tone);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 72),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Gap.md, vertical: Gap.md),
            child: Row(children: [
              Icon(icon, color: c, size: 24),
              const SizedBox(width: Gap.sm),
              Expanded(child: Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700))),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Header sambutan bergradien biru-indigo di Beranda.
class WelcomeHeader extends StatelessWidget {
  const WelcomeHeader({super.key, required this.name, required this.subtitle, this.trailing});
  final String name;
  final String subtitle;

  /// Aksi di pojok kanan atas header (mis. lonceng notifikasi).
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(Gap.lg),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [AppTheme.brand, AppTheme.indigo], begin: Alignment.topLeft, end: Alignment.bottomRight),
        borderRadius: BorderRadius.circular(AppTheme.radiusCard + 2),
        boxShadow: [BoxShadow(color: AppTheme.brand.withValues(alpha: 0.28), blurRadius: 24, offset: const Offset(0, 10))],
      ),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(subtitle, style: const TextStyle(color: Colors.white70, fontSize: 12.5, fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            Text('Halo, $name', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontSize: 19.5, fontWeight: FontWeight.w800, height: 1.2)),
          ]),
        ),
        if (trailing != null) trailing!,
      ]),
    );
  }
}

/// Baris daftar dalam kartu: pengganti ListTile polos agar semua daftar
/// memakai bentuk, jarak, dan target sentuh yang sama.
class CardTile extends StatelessWidget {
  const CardTile({super.key, required this.title, this.subtitle, this.leading, this.trailing, this.onTap, this.isThreeLine = false, this.spaced = false});
  final Widget title;
  final Widget? subtitle;
  final Widget? leading;
  final Widget? trailing;
  final VoidCallback? onTap;
  final bool isThreeLine;

  /// Beri jarak bawah sendiri (untuk Column/ListView tanpa separator).
  final bool spaced;

  @override
  Widget build(BuildContext context) {
    final card = Card(
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: Gap.md, vertical: 4),
        minVerticalPadding: 8,
        leading: leading,
        title: DefaultTextStyle.merge(style: const TextStyle(fontWeight: FontWeight.w700), child: title),
        subtitle: subtitle,
        isThreeLine: isThreeLine,
        trailing: trailing,
        onTap: onTap,
      ),
    );
    return spaced ? Padding(padding: const EdgeInsets.only(bottom: Gap.sm), child: card) : card;
  }
}

/// Baris "label: nilai" untuk kartu detail. Label tetap di sisi kiri, nilai
/// membungkus ke bawah bila panjang, sehingga aman di layar sempit.
class InfoRow extends StatelessWidget {
  const InfoRow(this.label, this.value, {super.key, this.valueColor});
  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    final muted = context.colors.onSurfaceVariant;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        // Label selalu satu baris; nilai memakai sisa lebar dan boleh membungkus.
        Text(label, maxLines: 1, style: TextStyle(fontSize: 12, color: muted)),
        const SizedBox(width: Gap.lg),
        Expanded(child: Text(value, textAlign: TextAlign.end, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: valueColor))),
      ]),
    );
  }
}

/// Kartu bagian dengan judul dan daftar baris di dalamnya.
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, required this.title, required this.children, this.trailing});
  final String title;
  final List<Widget> children;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(Gap.lg, Gap.md, Gap.lg, Gap.md),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800))),
            if (trailing != null) trailing!,
          ]),
          const SizedBox(height: Gap.xs),
          ...children,
        ]),
      ),
    );
  }
}

/// Kotak informasi berwarna (peringatan, catatan) dengan ikon dan teks.
class NoticeBox extends StatelessWidget {
  const NoticeBox({super.key, required this.message, this.icon = Icons.info_outline_rounded, this.tone = Tone.warning});
  final String message;
  final IconData icon;
  final Tone tone;

  @override
  Widget build(BuildContext context) {
    final c = context.tone(tone);
    return Container(
      padding: const EdgeInsets.all(Gap.md),
      decoration: BoxDecoration(color: c.withValues(alpha: 0.10), borderRadius: BorderRadius.circular(AppTheme.radiusControl), border: Border.all(color: c.withValues(alpha: 0.35))),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, size: 20, color: c),
        const SizedBox(width: Gap.sm),
        Expanded(child: Text(message, style: const TextStyle(fontSize: 12.5, height: 1.35, fontWeight: FontWeight.w600))),
      ]),
    );
  }
}

/// Nilai RX ONT dalam dBm dengan warna kualitas (ikon + teks, bukan warna saja).
class SignalChip extends StatelessWidget {
  const SignalChip(this.rx, {super.key, this.graded = true});
  final String rx;

  /// false untuk nilai tanpa ambang kualitas (TX): tampil netral.
  final bool graded;

  @override
  Widget build(BuildContext context) {
    final v = double.tryParse(rx.replaceAll(RegExp(r'[^0-9.\-]'), ''));
    final (tone, icon) = v == null || !graded
        ? (Tone.neutral, v == null ? Icons.signal_cellular_off_rounded : Icons.sensors_rounded)
        : v >= -25
            ? (Tone.success, Icons.signal_cellular_alt_rounded)
            : v >= -27
                ? (Tone.warning, Icons.signal_cellular_alt_2_bar_rounded)
                : (Tone.danger, Icons.signal_cellular_alt_1_bar_rounded);
    final c = context.tone(tone);
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(icon, size: 16, color: c),
      const SizedBox(width: 4),
      Text(v == null ? '-' : '${v.toStringAsFixed(1)} dBm', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c)),
    ]);
  }
}
