import 'package:flutter/material.dart';

/// Role pengguna aplikasi. Setiap role punya satu warna merek.
enum SalfanetRole { admin, teknisi, kolektor, agen, pelanggan }

/// Warna merek per role, untuk mode terang dan gelap.
///
/// Semua pasangan teks/latar di sini sudah diperiksa >= 4,5:1
/// (lihat docs/design/premium-colorful/TOKENS.md).
@immutable
class RoleColorTokens {
  const RoleColorTokens({
    required this.light,
    required this.dark,
    required this.deep,
    required this.containerLight,
    required this.onContainerLight,
    required this.containerDark,
    required this.onContainerDark,
    required this.darkBackground,
    required this.darkSurface,
    required this.textLight,
    required this.darkLow,
    required this.darkContainer,
    required this.darkHigh,
    required this.darkHighest,
    required this.darkBorder,
    required this.darkBorderStrong,
  });

  /// Warna merek di mode terang (juga latar hero; teks putih di atasnya).
  final Color light;

  /// Warna merek di mode gelap (teks gelap di atasnya).
  final Color dark;

  /// Nada lebih tua untuk ujung gradien hero.
  final Color deep;

  final Color containerLight;
  final Color onContainerLight;
  final Color containerDark;
  final Color onContainerDark;

  /// Latar halaman gelap yang sedikit bernuansa role.
  final Color darkBackground;
  final Color darkSurface;

  /// Warna merek untuk teks dan ikon di mode terang (di atas latar halaman,
  /// kartu, dan wadah netral). Satu nada lebih tua dari [light] supaya tetap
  /// >= 4,5:1 sampai di atas surfaceContainerHighest. [light] tetap dipakai
  /// untuk isi (hero, tombol dengan teks putih).
  final Color textLight;

  /// Tangga permukaan gelap, diturunkan dari [darkSurface] role yang sama
  /// supaya latar, kartu, wadah, dan garis tepi satu rona (tidak lagi
  /// memakai biru Admin untuk semua role).
  final Color darkLow;
  final Color darkContainer;
  final Color darkHigh;
  final Color darkHighest;
  final Color darkBorder;

  /// Tepi kontrol (input, tombol outline): >= 3:1 di atas [darkSurface].
  final Color darkBorderStrong;

  static const admin = RoleColorTokens(
    light: Color(0xFF465FFF),
    dark: Color(0xFF98A6FF),
    deep: Color(0xFF2F3FB8),
    containerLight: Color(0xFFE3E8FF),
    onContainerLight: Color(0xFF1B2470),
    containerDark: Color(0xFF232C6B),
    onContainerDark: Color(0xFFDDE3FF),
    darkBackground: Color(0xFF12182B),
    darkSurface: Color(0xFF1B2339),
    textLight: Color(0xFF3C51D9),
    darkLow: Color(0xFF151C30),
    darkContainer: Color(0xFF232C45),
    darkHigh: Color(0xFF2B3652),
    darkHighest: Color(0xFF303C63),
    darkBorder: Color(0xFF33415C),
    darkBorderStrong: Color(0xFF6B7894),
  );

  static const teknisi = RoleColorTokens(
    light: Color(0xFF0369A1),
    dark: Color(0xFF4FC3F7),
    deep: Color(0xFF064B73),
    containerLight: Color(0xFFE0F2FE),
    onContainerLight: Color(0xFF0C4A6E),
    containerDark: Color(0xFF0C3A58),
    onContainerDark: Color(0xFFBAE6FD),
    darkBackground: Color(0xFF0E1A2B),
    darkSurface: Color(0xFF172538),
    textLight: Color(0xFF0369A1),
    darkLow: Color(0xFF122032),
    darkContainer: Color(0xFF233042),
    darkHigh: Color(0xFF2C394A),
    darkHighest: Color(0xFF354152),
    darkBorder: Color(0xFF3C4858),
    darkBorderStrong: Color(0xFF6F7884),
  );

  static const kolektor = RoleColorTokens(
    light: Color(0xFFB45309),
    dark: Color(0xFFFBBF24),
    deep: Color(0xFF7C3A06),
    containerLight: Color(0xFFFEF3C7),
    onContainerLight: Color(0xFF78350F),
    containerDark: Color(0xFF4A2A0A),
    onContainerDark: Color(0xFFFDE68A),
    darkBackground: Color(0xFF171A20),
    darkSurface: Color(0xFF21252C),
    textLight: Color(0xFF994708),
    darkLow: Color(0xFF1C2026),
    darkContainer: Color(0xFF2C3037),
    darkHigh: Color(0xFF35393F),
    darkHighest: Color(0xFF3E4147),
    darkBorder: Color(0xFF45484E),
    darkBorderStrong: Color(0xFF75787C),
  );

  static const agen = RoleColorTokens(
    light: Color(0xFF047857),
    dark: Color(0xFF34D399),
    deep: Color(0xFF065F46),
    containerLight: Color(0xFFD1FAE5),
    onContainerLight: Color(0xFF064E3B),
    containerDark: Color(0xFF0B3D2E),
    onContainerDark: Color(0xFFA7F3D0),
    darkBackground: Color(0xFF0D1B26),
    darkSurface: Color(0xFF152633),
    textLight: Color(0xFF047253),
    darkLow: Color(0xFF11202C),
    darkContainer: Color(0xFF21313D),
    darkHigh: Color(0xFF2A3A45),
    darkHighest: Color(0xFF33424E),
    darkBorder: Color(0xFF3A4954),
    darkBorderStrong: Color(0xFF6E7881),
  );

  static const pelanggan = RoleColorTokens(
    light: Color(0xFF465FFF),
    dark: Color(0xFF98A6FF),
    deep: Color(0xFF2F3FB8),
    containerLight: Color(0xFFE3E8FF),
    onContainerLight: Color(0xFF1B2470),
    containerDark: Color(0xFF232C6B),
    onContainerDark: Color(0xFFDDE3FF),
    darkBackground: Color(0xFF12182B),
    darkSurface: Color(0xFF1B2339),
    textLight: Color(0xFF3C51D9),
    darkLow: Color(0xFF151C30),
    darkContainer: Color(0xFF232C45),
    darkHigh: Color(0xFF2B3652),
    darkHighest: Color(0xFF303C63),
    darkBorder: Color(0xFF33415C),
    darkBorderStrong: Color(0xFF6B7894),
  );

  static RoleColorTokens of(SalfanetRole role) => switch (role) {
        SalfanetRole.admin => admin,
        SalfanetRole.teknisi => teknisi,
        SalfanetRole.kolektor => kolektor,
        SalfanetRole.agen => agen,
        SalfanetRole.pelanggan => pelanggan,
      };

  /// Warna primer untuk teks, ikon, dan tombol: [textLight] di mode terang.
  Color primary(Brightness b) => b == Brightness.dark ? dark : textLight;
  Color container(Brightness b) => b == Brightness.dark ? containerDark : containerLight;
  Color onContainer(Brightness b) => b == Brightness.dark ? onContainerDark : onContainerLight;
  Color onPrimary(Brightness b) => b == Brightness.dark ? const Color(0xFF0B1120) : Colors.white;
}

/// Satu warna semantik: isi (ikon/teks/indikator), wadah tinted, dan teks di wadah.
@immutable
class SemanticPair {
  const SemanticPair(this.fg, this.container, this.onContainer);
  final Color fg;
  final Color container;
  final Color onContainer;

  static SemanticPair lerp(SemanticPair a, SemanticPair b, double t) => SemanticPair(
        Color.lerp(a.fg, b.fg, t)!,
        Color.lerp(a.container, b.container, t)!,
        Color.lerp(a.onContainer, b.onContainer, t)!,
      );
}

/// Warna semantik (sukses, peringatan, bahaya, informasi, netral) dengan
/// pasangan wadah/teks-wadah untuk terang dan gelap.
@immutable
class SemanticColors extends ThemeExtension<SemanticColors> {
  const SemanticColors({
    required this.success,
    required this.warning,
    required this.danger,
    required this.info,
    required this.neutral,
  });

  final SemanticPair success;
  final SemanticPair warning;
  final SemanticPair danger;
  final SemanticPair info;
  final SemanticPair neutral;

  static const light = SemanticColors(
    success: SemanticPair(Color(0xFF047857), Color(0xFFD1FAE5), Color(0xFF064E3B)),
    warning: SemanticPair(Color(0xFFAB4F09), Color(0xFFFEF3C7), Color(0xFF78350F)),
    danger: SemanticPair(Color(0xFFB91C1C), Color(0xFFFEE2E2), Color(0xFF7F1D1D)),
    info: SemanticPair(Color(0xFF1D4ED8), Color(0xFFDBEAFE), Color(0xFF1E3A8A)),
    neutral: SemanticPair(Color(0xFF475569), Color(0xFFE2E8F0), Color(0xFF1E293B)),
  );

  static const dark = SemanticColors(
    success: SemanticPair(Color(0xFF34D399), Color(0xFF0B3D2E), Color(0xFFA7F3D0)),
    warning: SemanticPair(Color(0xFFFBBF24), Color(0xFF4A2A0A), Color(0xFFFDE68A)),
    danger: SemanticPair(Color(0xFFF87171), Color(0xFF4C1414), Color(0xFFFECACA)),
    info: SemanticPair(Color(0xFF60A5FA), Color(0xFF16264F), Color(0xFFBFDBFE)),
    neutral: SemanticPair(Color(0xFF94A3B8), Color(0xFF1E293B), Color(0xFFCBD5E1)),
  );

  static SemanticColors of(Brightness b) => b == Brightness.dark ? dark : light;

  /// Cocokkan teks status umum (aktif, lunas, menunggu, gagal, ...) ke pasangan warna.
  SemanticPair forStatus(String status) {
    switch (status.toLowerCase()) {
      case 'active':
      case 'paid':
      case 'approved':
      case 'installed':
      case 'success':
      case 'completed':
      case 'credited':
      case 'resolved':
        return success;
      case 'isolated':
      case 'overdue':
      case 'pending':
      case 'waiting':
      case 'suspended':
      case 'in_progress':
      case 'waiting_customer':
        return warning;
      case 'stop':
      case 'stopped':
      case 'blocked':
      case 'cancelled':
      case 'rejected':
      case 'failed':
      case 'expired':
        return danger;
      case 'open':
        return info;
      default:
        return neutral;
    }
  }

  @override
  SemanticColors copyWith({SemanticPair? success, SemanticPair? warning, SemanticPair? danger, SemanticPair? info, SemanticPair? neutral}) =>
      SemanticColors(
        success: success ?? this.success,
        warning: warning ?? this.warning,
        danger: danger ?? this.danger,
        info: info ?? this.info,
        neutral: neutral ?? this.neutral,
      );

  @override
  SemanticColors lerp(ThemeExtension<SemanticColors>? other, double t) {
    if (other is! SemanticColors) return this;
    return SemanticColors(
      success: SemanticPair.lerp(success, other.success, t),
      warning: SemanticPair.lerp(warning, other.warning, t),
      danger: SemanticPair.lerp(danger, other.danger, t),
      info: SemanticPair.lerp(info, other.info, t),
      neutral: SemanticPair.lerp(neutral, other.neutral, t),
    );
  }
}

/// Warna hero (kartu utama dashboard): isi merek dua nada dan warna teks di atasnya.
@immutable
class SalfanetBrand extends ThemeExtension<SalfanetBrand> {
  const SalfanetBrand({required this.heroStart, required this.heroEnd, required this.heroForeground});

  final Color heroStart;
  final Color heroEnd;
  final Color heroForeground;

  factory SalfanetBrand.forRole(SalfanetRole role, Brightness b) {
    final t = RoleColorTokens.of(role);
    if (b == Brightness.dark) {
      return SalfanetBrand(
        heroStart: t.containerDark,
        heroEnd: Color.lerp(t.containerDark, t.dark, 0.18)!,
        heroForeground: t.onContainerDark,
      );
    }
    return SalfanetBrand(heroStart: t.light, heroEnd: t.deep, heroForeground: Colors.white);
  }

  /// Cadangan untuk tema yang belum memasang ekstensi: ikut warna primer tema.
  factory SalfanetBrand.fromScheme(ColorScheme s) {
    if (s.brightness == Brightness.dark) {
      return SalfanetBrand(
        heroStart: s.primaryContainer,
        heroEnd: Color.lerp(s.primaryContainer, s.primary, 0.18)!,
        heroForeground: s.onPrimaryContainer,
      );
    }
    return SalfanetBrand(heroStart: s.primary, heroEnd: Color.lerp(s.primary, Colors.black, 0.3)!, heroForeground: s.onPrimary);
  }

  @override
  SalfanetBrand copyWith({Color? heroStart, Color? heroEnd, Color? heroForeground}) => SalfanetBrand(
        heroStart: heroStart ?? this.heroStart,
        heroEnd: heroEnd ?? this.heroEnd,
        heroForeground: heroForeground ?? this.heroForeground,
      );

  @override
  SalfanetBrand lerp(ThemeExtension<SalfanetBrand>? other, double t) {
    if (other is! SalfanetBrand) return this;
    return SalfanetBrand(
      heroStart: Color.lerp(heroStart, other.heroStart, t)!,
      heroEnd: Color.lerp(heroEnd, other.heroEnd, t)!,
      heroForeground: Color.lerp(heroForeground, other.heroForeground, t)!,
    );
  }
}

/// Hierarki permukaan. Tiap lapisan punya warna sendiri (sebelumnya semua
/// surfaceContainer disamakan satu warna).
abstract final class SurfaceTokens {
  static const lightBackground = Color(0xFFF1F4F9);
  static const lightSurface = Color(0xFFFFFFFF);
  static const lightLow = Color(0xFFF7F9FC);
  static const lightContainer = Color(0xFFEEF2F7);
  static const lightHigh = Color(0xFFE6EBF2);
  static const lightHighest = Color(0xFFDCE3EC);
  static const lightText = Color(0xFF0F172A);
  static const lightMuted = Color(0xFF4B5768);
  static const lightBorder = Color(0xFFCBD5E1);

  static const darkText = Color(0xFFE6EAF2);
  static const darkMuted = Color(0xFFA3AEC2);
}

/// ColorScheme lengkap untuk satu role: hierarki surface berlapis, wadah merek,
/// dan teks yang lulus kontras. Dipakai aplikasi lewat `ThemeData(colorScheme: ...)`.
ColorScheme buildSalfanetColorScheme(SalfanetRole role, Brightness b) {
  final t = RoleColorTokens.of(role);
  final dark = b == Brightness.dark;
  final primary = t.primary(b);
  final sem = SemanticColors.of(b);
  return ColorScheme.fromSeed(seedColor: t.light, brightness: b).copyWith(
    primary: primary,
    onPrimary: t.onPrimary(b),
    primaryContainer: t.container(b),
    onPrimaryContainer: t.onContainer(b),
    secondaryContainer: t.container(b),
    onSecondaryContainer: t.onContainer(b),
    surface: dark ? t.darkSurface : SurfaceTokens.lightSurface,
    onSurface: dark ? SurfaceTokens.darkText : SurfaceTokens.lightText,
    onSurfaceVariant: dark ? SurfaceTokens.darkMuted : SurfaceTokens.lightMuted,
    surfaceTint: Colors.transparent,
    surfaceContainerLowest: dark ? t.darkSurface : SurfaceTokens.lightSurface,
    surfaceContainerLow: dark ? t.darkLow : SurfaceTokens.lightLow,
    surfaceContainer: dark ? t.darkContainer : SurfaceTokens.lightContainer,
    surfaceContainerHigh: dark ? t.darkHigh : SurfaceTokens.lightHigh,
    surfaceContainerHighest: dark ? t.darkHighest : SurfaceTokens.lightHighest,
    outline: dark ? t.darkBorderStrong : const Color(0xFF7D8799),
    outlineVariant: dark ? t.darkBorder : SurfaceTokens.lightBorder,
    error: sem.danger.fg,
    errorContainer: sem.danger.container,
    onErrorContainer: sem.danger.onContainer,
  );
}

/// Warna latar halaman (scaffold) untuk role dan mode tertentu.
Color salfanetBackground(SalfanetRole role, Brightness b) =>
    b == Brightness.dark ? RoleColorTokens.of(role).darkBackground : SurfaceTokens.lightBackground;

/// Ekstensi tema yang perlu dipasang bersama colorScheme di tiap aplikasi.
List<ThemeExtension<dynamic>> buildSalfanetExtensions(SalfanetRole role, Brightness b) =>
    [SemanticColors.of(b), SalfanetBrand.forRole(role, b)];

extension SalfanetThemeContext on BuildContext {
  /// Warna semantik; bila tema belum memasang ekstensi, dipakai nilai baku sesuai mode.
  SemanticColors get semanticColors =>
      Theme.of(this).extension<SemanticColors>() ?? SemanticColors.of(Theme.of(this).brightness);

  SalfanetBrand get salfanetBrand =>
      Theme.of(this).extension<SalfanetBrand>() ?? SalfanetBrand.fromScheme(Theme.of(this).colorScheme);
}
