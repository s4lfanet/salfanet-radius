import 'dart:async';

import 'package:flutter/material.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';

import 'core/api/api_client.dart';
import 'core/location/tracking_controller.dart';
import 'core/push/push_service.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'features/auth/auth_provider.dart';
import 'features/auth/login_screen.dart';
import 'features/notifications/notifications_provider.dart';
import 'features/shell/main_shell.dart';
import 'features/splash/splash_screen.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('id_ID', null);
  final themeController = ThemeController();
  await themeController.restore();
  await PushService.instance.initialize();
  runApp(CollectorApp(themeController: themeController));
}

class CollectorApp extends StatelessWidget {
  const CollectorApp({super.key, required this.themeController});
  final ThemeController themeController;

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: themeController),
        ChangeNotifierProvider(create: (_) => AuthProvider()..bootstrap()),
        ChangeNotifierProvider(create: (_) => NotificationsProvider()),
        ChangeNotifierProvider(create: (_) => TrackingController()),
      ],
      child: Consumer<ThemeController>(
        builder: (context, theme, _) => MaterialApp(
          title: 'Salfanet Kolektor',
          navigatorKey: PushService.instance.navigatorKey,
          debugShowCheckedModeBanner: false,
          theme: AppTheme.light,
          darkTheme: AppTheme.dark,
          themeMode: theme.mode,
          builder: (context, child) {
            final mq = MediaQuery.of(context);
            final s = mq.textScaler.scale(14) / 14;
            return MediaQuery(data: mq.copyWith(textScaler: TextScaler.linear(s.clamp(0.85, 1.0))), child: child!);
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
  // opening motion reads once instead of flashing past.
  bool _splashHeld = false;

  @override
  void initState() {
    super.initState();
    ApiClient.instance.onUnauthorized = () {
      context.read<TrackingController>().reset();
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
    } else if (auth.status == AuthStatus.authenticated) {
      child = const MainShell(key: ValueKey('shell'));
    } else {
      child = const LoginScreen(key: ValueKey('login'));
    }
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 350),
      child: child,
    );
  }
}
