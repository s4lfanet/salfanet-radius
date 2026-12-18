# Design System (`mobile/shared_ui`)

Sumber kebenaran ada di kode; panduan pemakaian: `docs/NATIVE_APK_SHARED_UI_GUIDE.md`.

**Token**: `tokens.dart`, `design_tokens.dart` — `SalfanetRole` (admin, teknisi, kolektor, agen, pelanggan), `RoleColorTokens`, `SemanticColors`/`SemanticPair`, `AppMotion` (durasi, `reduced(context)`), `WindowSize` (breakpoint).

**Komponen**: `HeroCard`, `ColoredStatCard`, `ProgressCard`, `QuickActionTile`, `StatusChip`, `AnimatedValueText`, `FadeSlideIn`, `PremiumBackdrop`, `SectionHeader`, `RoleIconTile`, `MenuGrid`/`MenuSection`/`MenuTile`, `SkeletonList`, `LoginShell`, `PermissionGuideSheet`, `PaymentOutcome`, `CustomerFilterButton`, `InvoicePrintData`.

**Layout adaptif**: `adaptiveNavScaffold`, `ResponsiveContainer`, `ListDetailLayout` (≥ 840 dp), `LazyIndexedStack`, `SalfanetPageTransitionsBuilder`.

**Tes**: `contrast_audit_test`, `golden_test`, `dashboard_golden_test`, `premium_golden_test`, `premium_components_test`, `menu_grid_test`, `login_shell_test`, `page_transitions_test`, `payment_outcome_test`, `invoice_print_test`, `shared_ui_test`.

Font tunggal Plus Jakarta Sans (dibundel). Angka uang memakai figur tabular.
