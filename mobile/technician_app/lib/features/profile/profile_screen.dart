import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/state_views.dart';

/// Profile of the signed-in technician, read-only: name, email and phone are
/// edited by an admin.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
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
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/technician/profile');
      final p = res is Map && res['profile'] is Map ? Map<String, dynamic>.from(res['profile'] as Map) : <String, dynamic>{};
      if (!mounted) return;
      setState(() {
        _p = p;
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
                      Text(str(_p['name'], str(_p['username'])), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                      Text(str(_p['username'], str(_p['phone'])), style: TextStyle(color: context.colors.onSurfaceVariant)),
                    ]),
                  ),
                ]),
              ),
            ),
            const SizedBox(height: Gap.lg),
            _Field(label: 'Nama', value: str(_p['name'], '-')),
            _Field(label: 'Email', value: str(_p['email'], '-')),
            _Field(label: 'Telepon', value: str(_p['phone'], '-')),
            const SizedBox(height: Gap.sm),
            Text(
              'Data profil hanya dapat diubah oleh admin. Hubungi admin jika ada yang perlu diperbarui.',
              style: TextStyle(fontSize: 12.5, color: context.colors.onSurfaceVariant),
            ),
          ]),
        ),
      ),
    );
  }
}

/// One read-only profile value.
class _Field extends StatelessWidget {
  const _Field({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Gap.md),
      child: Semantics(
        label: '$label: $value',
        excludeSemantics: true,
        child: InputDecorator(
          decoration: InputDecoration(labelText: label, suffixIcon: const Icon(Icons.lock_outline, size: 18)),
          child: Text(value),
        ),
      ),
    );
  }
}
