/// Fondasi UI bersama untuk keempat APK Salfanet.
///
/// Paket ini sengaja TIDAK bergantung pada tema, provider, maupun API milik
/// aplikasi mana pun: semua warna diambil dari `Theme.of(context)`, sehingga
/// identitas warna tiap role dan branding dinamis customer tetap utuh.
library;

export 'src/adaptive_nav.dart';
export 'src/customer_filter.dart';
export 'src/design_tokens.dart';
export 'src/invoice_print.dart';
export 'src/lazy_indexed_stack.dart';
export 'src/login_shell.dart';
export 'src/menu_grid.dart';
export 'src/page_transitions.dart';
export 'src/payment_outcome.dart';
export 'src/list_detail_layout.dart';
export 'src/permission_guide.dart';
export 'src/premium_components.dart';
export 'src/responsive_container.dart';
export 'src/role_icon_tile.dart';
export 'src/section_header.dart';
export 'src/skeleton.dart';
export 'src/tokens.dart';
