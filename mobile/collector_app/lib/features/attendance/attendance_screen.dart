import 'dart:async';

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
import '../../core/location/tracking_controller.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/dialogs.dart';
import '../../core/widgets/state_views.dart';

final _timeFmt = DateFormat('HH:mm');

String _clock(dynamic iso) {
  final d = DateTime.tryParse('${iso ?? ''}');
  return d == null ? '-' : _timeFmt.format(d.toLocal());
}

/// Today's shift: check in with a selfie and position, rest breaks, check out.
class AttendanceScreen extends StatefulWidget {
  const AttendanceScreen({super.key});

  @override
  State<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends State<AttendanceScreen> with WidgetsBindingObserver {
  Map<String, dynamic>? _data;
  String? _error;
  bool _loading = true;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiClient.instance.get('/api/attendance/me');
      if (!mounted) return;
      setState(() {
        _data = Map<String, dynamic>.from(res as Map);
        _error = null;
        _loading = false;
      });
      context.read<TrackingController>().sync();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<Position> _currentPosition() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw ApiException('GPS mati. Aktifkan lokasi lalu coba lagi.');
    }
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
    if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
      throw ApiException('Izin lokasi ditolak. Aktifkan di pengaturan aplikasi.');
    }
    try {
      return await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 25)),
      );
    } on TimeoutException {
      throw ApiException('Lokasi belum terbaca. Coba di tempat terbuka.');
    }
  }

  Future<void> _punch(bool checkIn) async {
    final data = _data;
    if (data == null || _busy) return;
    final rules = (checkIn ? data['shift'] : data['currentShift']) as Map?;
    final needPhoto = rules?['requirePhoto'] == true;
    setState(() => _busy = true);
    try {
      final pos = await _currentPosition();
      String? photoPath;
      if (needPhoto) {
        final shot = await ImagePicker().pickImage(
          source: ImageSource.camera,
          preferredCameraDevice: CameraDevice.front,
          imageQuality: 70,
          maxWidth: 1280,
        );
        if (shot == null) return;
        photoPath = shot.path;
      }
      await ApiClient.instance.postForm(
        checkIn ? '/api/attendance/me/check-in' : '/api/attendance/me/check-out',
        {
          'lat': pos.latitude,
          'lng': pos.longitude,
          'accuracy': pos.accuracy,
          'mock': pos.isMocked ? '1' : '0',
        },
        filePath: photoPath,
      );
      if (!mounted) return;
      showToast(context, checkIn ? 'Absen masuk tercatat' : 'Absen pulang tercatat');
      await _load();
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _toggleBreak(bool start) async {
    if (_busy) return;
    if (start) {
      final ok = await confirmAction(
        context,
        title: 'Mulai istirahat?',
        message: 'Pelacakan lokasi berhenti selama istirahat dan lanjut lagi saat Anda mengakhirinya.',
        confirmLabel: 'Mulai istirahat',
      );
      if (!ok || !mounted) return;
    }
    setState(() => _busy = true);
    try {
      await ApiClient.instance.post('/api/tracking/break', data: {'action': start ? 'start' : 'end'});
      if (!mounted) return;
      showToast(context, start ? 'Istirahat dimulai' : 'Istirahat selesai');
      await _load();
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _giveConsent() async {
    setState(() => _busy = true);
    try {
      await ApiClient.instance.post('/api/tracking/consent', data: {'deviceInfo': 'Android'});
      await Permission.locationWhenInUse.request();
      await Permission.notification.request();
      if (!mounted) return;
      await context.read<TrackingController>().sync();
      if (mounted) showToast(context, 'Persetujuan tercatat');
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tracking = context.watch<TrackingController>();
    final data = _data;
    return DataStateView(
      loading: _loading,
      error: _error,
      isEmpty: false,
      emptyIcon: Icons.fingerprint,
      emptyMessage: '',
      onRetry: _load,
      child: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(Gap.page),
          children: [
            Text('Absen', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: Gap.lg),
            if (data != null) ..._body(context, data, tracking),
          ],
        ),
      ),
    );
  }

  List<Widget> _body(BuildContext context, Map<String, dynamic> data, TrackingController tracking) {
    final phase = '${data['phase']}';
    final trackingEnabled = (data['employee'] as Map?)?['trackingEnabled'] == true;
    final onBreak = data['onBreak'] == true;
    final widgets = <Widget>[];

    if (trackingEnabled && tracking.reason == 'NO_CONSENT') {
      widgets.add(_ConsentCard(busy: _busy, onAgree: _giveConsent));
      widgets.add(const SizedBox(height: Gap.lg));
    }

    if (phase == 'READY') {
      final shift = Map<String, dynamic>.from(data['shift'] as Map);
      final location = shift['location'] as Map?;
      widgets.add(_Panel(
        title: '${shift['name']}',
        subtitle: shift['isOnCall'] == true
            ? 'Siaga 24 jam, mulai ${_clock(shift['start'])}'
            : '${_clock(shift['start'])} - ${_clock(shift['end'])}',
        lines: [
          if (location != null) 'Lokasi: ${location['name']} (radius ${location['radiusMeters']} m)',
          if (shift['requirePhoto'] == true) 'Perlu foto selfie',
        ],
      ));
      widgets.add(const SizedBox(height: Gap.lg));
      widgets.add(_BigButton(
        label: 'Absen masuk',
        icon: Icons.login,
        busy: _busy,
        onPressed: () => _punch(true),
      ));
    } else if (phase == 'IN') {
      final cur = Map<String, dynamic>.from(data['current'] as Map);
      final late = (cur['lateMinutes'] as num?)?.toInt() ?? 0;
      widgets.add(_Panel(
        title: onBreak ? 'Sedang istirahat' : 'Sedang bertugas',
        subtitle: '${cur['shiftName'] ?? 'Shift'}, masuk ${_clock(cur['checkInAt'])}',
        lines: [if (late > 0) 'Terlambat $late menit'],
      ));
      widgets.add(const SizedBox(height: Gap.md));
      widgets.add(_TrackingLine(tracking: tracking, trackingEnabled: trackingEnabled));
      widgets.add(const SizedBox(height: Gap.lg));
      if (trackingEnabled) {
        widgets.add(OutlinedButton.icon(
          onPressed: _busy ? null : () => _toggleBreak(!onBreak),
          icon: Icon(onBreak ? Icons.play_arrow : Icons.free_breakfast_outlined),
          label: Text(onBreak ? 'Akhiri istirahat' : 'Mulai istirahat'),
          style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52)),
        ));
        widgets.add(const SizedBox(height: Gap.md));
      }
      widgets.add(_BigButton(
        label: 'Absen pulang',
        icon: Icons.logout,
        busy: _busy,
        onPressed: onBreak ? null : () => _punch(false),
      ));
      if (onBreak) {
        widgets.add(const SizedBox(height: Gap.sm));
        widgets.add(Text('Akhiri istirahat dulu sebelum absen pulang.', style: Theme.of(context).textTheme.bodySmall));
      }
    } else if (phase == 'DONE') {
      final cur = Map<String, dynamic>.from(data['current'] as Map);
      widgets.add(_Panel(
        title: 'Absen hari ini selesai',
        subtitle: 'Masuk ${_clock(cur['checkInAt'])}, pulang ${_clock(cur['checkOutAt'])}',
        lines: [
          if ((cur['workMinutes'] as num? ?? 0) > 0) 'Durasi ${(cur['workMinutes'] as num) ~/ 60} jam ${(cur['workMinutes'] as num) % 60} menit',
        ],
      ));
    } else {
      widgets.add(const EmptyState(
        icon: Icons.event_busy,
        message: 'Belum ada jadwal shift untuk Anda hari ini.',
        hint: 'Hubungi admin untuk mengatur jadwal.',
      ));
    }
    return widgets;
  }
}

class _Panel extends StatelessWidget {
  const _Panel({required this.title, required this.subtitle, required this.lines});
  final String title;
  final String subtitle;
  final List<String> lines;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Gap.lg),
      decoration: BoxDecoration(
        color: t.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(AppTheme.radiusCard),
        border: Border.all(color: t.colorScheme.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: t.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: Gap.xs),
          Text(subtitle, style: t.textTheme.bodyMedium),
          for (final l in lines) ...[
            const SizedBox(height: Gap.xs),
            Text(l, style: t.textTheme.bodySmall?.copyWith(color: t.colorScheme.onSurfaceVariant)),
          ],
        ],
      ),
    );
  }
}

class _BigButton extends StatelessWidget {
  const _BigButton({required this.label, required this.icon, required this.busy, required this.onPressed});
  final String label;
  final IconData icon;
  final bool busy;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton.icon(
      onPressed: busy ? null : onPressed,
      icon: busy
          ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
          : Icon(icon),
      label: Text(label),
      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56), textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
    );
  }
}

class _TrackingLine extends StatelessWidget {
  const _TrackingLine({required this.tracking, required this.trackingEnabled});
  final TrackingController tracking;
  final bool trackingEnabled;

  @override
  Widget build(BuildContext context) {
    if (!trackingEnabled) return const SizedBox.shrink();
    final t = Theme.of(context);
    final (IconData icon, String text) = switch (tracking.reason) {
      _ when tracking.active => (Icons.my_location, 'Pelacakan lokasi aktif${tracking.pending > 0 ? ' (${tracking.pending} titik menunggu kirim)' : ''}'),
      'ON_BREAK' => (Icons.pause_circle_outline, 'Pelacakan berhenti selama istirahat'),
      'NO_CONSENT' => (Icons.info_outline, 'Pelacakan belum aktif: persetujuan belum diberikan'),
      'NO_PERMISSION' => (Icons.location_off, 'Lokasi tidak bisa dibaca. Aktifkan GPS dan izin lokasi'),
      _ => (Icons.location_disabled, 'Pelacakan tidak aktif'),
    };
    return Row(
      children: [
        Icon(icon, size: 18, color: t.colorScheme.onSurfaceVariant),
        const SizedBox(width: Gap.sm),
        Expanded(child: Text(text, style: t.textTheme.bodySmall)),
      ],
    );
  }
}

class _ConsentCard extends StatelessWidget {
  const _ConsentCard({required this.busy, required this.onAgree});
  final bool busy;
  final VoidCallback onAgree;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(Gap.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusCard),
        border: Border.all(color: t.colorScheme.primary),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Persetujuan pelacakan lokasi', style: t.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: Gap.sm),
          const Text(
            'Perusahaan mencatat posisi HP Anda selama shift berlangsung, yaitu sejak absen masuk sampai absen pulang. '
            'Pelacakan berhenti saat Anda memulai istirahat dan setelah absen pulang. '
            'Posisi bisa dilihat admin untuk memantau pekerjaan lapangan, dan disimpan 90 hari. '
            'Selama pelacakan berjalan, ada notifikasi tetap di layar HP Anda. '
            'Anda dapat mencabut persetujuan kapan saja di menu Akun.',
          ),
          const SizedBox(height: Gap.md),
          FilledButton(
            onPressed: busy ? null : onAgree,
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
            child: const Text('Saya setuju'),
          ),
        ],
      ),
    );
  }
}

/// Absensi as a page opened from Menu, with its own app bar and back button.
class AttendancePage extends StatelessWidget {
  const AttendancePage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Absensi')),
        body: const SafeArea(child: AttendanceScreen()),
      );
}
