import 'package:admin_app/models/admin_user.dart';
import 'package:admin_app/features/auth/auth_provider.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

/// MaterialApp yang menyediakan AuthProvider (admin), karena widget bersama
/// seperti DetailHeader/ActionBar membaca izin akun.
class AuthMaterialApp extends StatelessWidget {
  const AuthMaterialApp({super.key, this.theme, this.home, this.debugShowCheckedModeBanner = true});

  final ThemeData? theme;
  final Widget? home;
  final bool debugShowCheckedModeBanner;

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (_) => AuthProvider()..user = AdminUser(id: '1', username: 'admin', name: 'Rina Kartika', role: 'SUPER_ADMIN'),
      child: MaterialApp(theme: theme, home: home, debugShowCheckedModeBanner: debugShowCheckedModeBanner),
    );
  }
}
