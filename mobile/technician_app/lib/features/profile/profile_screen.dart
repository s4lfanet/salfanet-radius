import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/state_views.dart';

/// Name and email of the signed-in technician. The phone number or username is set by the admin.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  Map<String, dynamic> _p = const {};
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/profile');
      final p = res is Map && res['profile'] is Map ? Map<String, dynamic>.from(res['profile'] as Map) : <String, dynamic>{};
      if (!mounted) return;
      setState(() {
        _p = p;
        _name.text = str(p['name'], '');
        _email.text = str(p['email'], '');
        _error = null;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) return showToast(context, 'Nama tidak boleh kosong.');
    await runAction(context, () async {
      await ApiClient.instance.put('/api/technician/profile', data: {'name': _name.text.trim(), 'email': _email.text.trim()});
    }, success: 'Profil disimpan');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Profil')),
      body: SafeArea(
        child: DataStateView(
          loading: _loading,
          error: _error,
          isEmpty: false,
          emptyIcon: Icons.person_outline,
          emptyMessage: '',
          onRetry: _load,
          child: ListView(padding: const EdgeInsets.all(Gap.page), children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(Gap.lg),
                child: Row(children: [
                  RoleIconTile(icon: Icons.person_rounded, color: context.tone(Tone.primary), size: 52),
                  const SizedBox(width: Gap.md),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(str(_p['name'], str(_p['username'])), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      Text(str(_p['username'], str(_p['phone'])), style: TextStyle(color: context.colors.onSurfaceVariant)),
                    ]),
                  ),
                ]),
              ),
            ),
            const SizedBox(height: Gap.lg),
            TextField(controller: _name, decoration: const InputDecoration(labelText: 'Nama')),
            const SizedBox(height: Gap.md),
            TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: Gap.lg),
            FilledButton(onPressed: _save, style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)), child: const Text('Simpan')),
          ]),
        ),
      ),
    );
  }
}
