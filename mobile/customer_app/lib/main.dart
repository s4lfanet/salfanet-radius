import 'dart:async';

import 'package:flutter/material.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';

import 'core/api/api_client.dart';
import 'core/company/company_provider.dart';
import 'core/push/push_service.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'features/auth/auth_provider.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/otp_screen.dart';
import 'features/dashboard/dashboard_provider.dart';
import 'features/dashboard/promo_provider.dart';
import 'features/invoices/invoice_provider.dart';
import 'features/notifications/notifications_provider.dart';
import 'features/referral/referral_provider.dart';
import 'features/renewal/renewal_provider.dart';
import 'features/shell/main_shell.dart';
import 'features/splash/splash_screen.dart';
import 'features/suspend/suspend_provider.dart';
import 'features/tickets/ticket_provider.dart';
import 'features/topup/topup_provider.dart';
import 'features/upgrade/upgrade_provider.dart';
import 'features/wifi/wifi_provider.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('id_ID', null);
  await ApiClient.instance.restoreSavedBaseUrl();
  await PushService.instance.initialize();
  runApp(const CustomerApp());
}

class CustomerApp extends StatelessWidget {
  const CustomerApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()..bootstrap()),
        ChangeNotifierProvider(create: (_) => InvoiceProvider()),
        ChangeNotifierProvider(create: (_) => WifiProvider()),
        ChangeNotifierProvider(create: (_) => TicketProvider()),
        ChangeNotifierProvider(create: (_) => DashboardProvider()),
        ChangeNotifierProvider(create: (_) => NotificationsProvider()),
        ChangeNotifierProvider(create: (_) => ReferralProvider()),
        ChangeNotifierProvider(create: (_) => RenewalProvider()),
        ChangeNotifierProvider(create: (_) => TopupProvider()),
        ChangeNotifierProvider(create: (_) => UpgradeProvider()),
        ChangeNotifierProvider(create: (_) => SuspendProvider()),
        ChangeNotifierProvider(create: (_) => ThemeController()..restore()),
        ChangeNotifierProvider(create: (_) => CompanyProvider()..load()),
        ChangeNotifierProvider(create: (_) => PromoProvider()),
      ],
      child: Consumer<ThemeController>(
        builder: (context, themeCtl, _) => MaterialApp(
          title: 'Salfanet Customer',
          debugShowCheckedModeBanner: false,
          navigatorKey: PushService.instance.navigatorKey,
          theme: AppTheme.light(),
          darkTheme: AppTheme.dark(),
          themeMode: themeCtl.mode,
          builder: (context, child) {
            final mq = MediaQuery.of(context);
            final s = mq.textScaler.scale(14) / 14;
            return MediaQuery(
              data: mq.copyWith(
                textScaler: TextScaler.linear(s.clamp(0.85, 1.0)),
              ),
              child: child!,
            );
          },
          home: const _AuthGate(),
        ),
      ),
    );
  }
}

class _AuthGate extends StatefulWidget {
  const _AuthGate();

  @override
  State<_AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<_AuthGate> {
  AuthStatus? _lastStatus;

  // Splash stays up this long even when auth resolves instantly, so the
  // opening motion reads once instead of flickering by.
  bool _splashHeld = false;

  @override
  void initState() {
    super.initState();
    ApiClient.instance.onUnauthorized = () {
      context.read<AuthProvider>().forceLogout();
    };
    Timer(const Duration(milliseconds: 1700), () {
      if (mounted) setState(() => _splashHeld = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    // Keluar atau sesi habis saat ada halaman terbuka di atas beranda: tutup semuanya agar login tidak tertutup halaman lama.
    if (_lastStatus == AuthStatus.authenticated && auth.status == AuthStatus.unauthenticated) {
      WidgetsBinding.instance.addPostFrameCallback((_) => PushService.instance.navigatorKey.currentState?.popUntil((r) => r.isFirst));
    }
    _lastStatus = auth.status;
    final Widget child;
    if (!_splashHeld || auth.status == AuthStatus.unknown) {
      child = const SplashScreen(key: ValueKey('splash'));
    } else if (auth.status == AuthStatus.unauthenticated) {
      child = auth.pendingPhone != null
          ? const OtpScreen(key: ValueKey('otp'))
          : const LoginScreen(key: ValueKey('login'));
    } else {
      child = const MainShell(key: ValueKey('shell'));
    }
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 350),
      child: child,
    );
  }
}
