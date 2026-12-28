import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../core/api/api_client.dart';
import '../../core/location/gps.dart';
import '../../core/theme/app_theme.dart';
import '../../core/ui/helpers.dart';
import '../../core/widgets/state_views.dart';
import 'customers_screen.dart' show CustomerDetailScreen;

// Warna titik sama dengan peta teknisi di web.
const _online = Color(0xFF059669);
const _offline = Color(0xFF64748B);
const _isolated = Color(0xFFDC2626);
const _expired = Color(0xFFD97706);
const _odpColor = Color(0xFF0891B2);
const _meColor = Color(0xFF2563EB);

double? _num(dynamic v) => v is num ? v.toDouble() : double.tryParse('$v');

LatLng? _point(Map m) {
  final lat = _num(m['latitude']);
  final lng = _num(m['longitude']);
  if (lat == null || lng == null || (lat == 0 && lng == 0)) return null;
  if (lat.abs() > 90 || lng.abs() > 180) return null;
  return LatLng(lat, lng);
}

/// Akun aktif yang PPPoE-nya putus tampil abu-abu.
Color _toneOf(Map<String, dynamic> c) {
  final status = str(c['status'], '');
  if (status == 'active') return c['isOnline'] == false ? _offline : _online;
  if (status == 'isolated' || status == 'suspended') return _isolated;
  if (status == 'expired' || status == 'blocked') return _expired;
  return _offline;
}

/// Pelanggan berkoordinat beserta ODP-nya, mengikuti filter daftar pelanggan.
class CustomerMapScreen extends StatefulWidget {
  const CustomerMapScreen({super.key, required this.query});
  final Map<String, dynamic> query;

  @override
  State<CustomerMapScreen> createState() => _CustomerMapScreenState();
}

class _CustomerMapScreenState extends State<CustomerMapScreen> {
  final _map = MapController();
  List<Map<String, dynamic>> _customers = [];
  List<Map<String, dynamic>> _odps = [];
  String? _error;
  bool _loading = true;
  bool _showOdp = true;
  bool _satellite = false;
  bool _locating = false;
  LatLng? _me;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ApiClient.instance.get('/api/technician/customers', query: {...widget.query, 'map': '1'});
      if (!mounted) return;
      setState(() {
        _customers = maps(res is Map ? res['points'] : null).where((c) => _point(c) != null).toList();
        _odps = maps(res is Map ? res['odps'] : null).where((o) => _point(o) != null).toList();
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

  Future<void> _locateMe() async {
    setState(() => _locating = true);
    try {
      final pos = await readPosition();
      if (!mounted) return;
      final me = LatLng(pos.latitude, pos.longitude);
      setState(() => _me = me);
      _map.move(me, 17);
    } on ApiException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Widget _dot(Color color, {BoxShape shape = BoxShape.circle}) => DecoratedBox(
        decoration: BoxDecoration(
          color: color,
          shape: shape,
          borderRadius: shape == BoxShape.rectangle ? BorderRadius.circular(4) : null,
          border: Border.all(color: Colors.white, width: 2),
          boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 3)],
        ),
      );

  Widget _body() {
    if (_loading) return const LoadingView();
    if (_error != null) return ErrorView(message: _error!, onRetry: _load);
    if (_customers.isEmpty) {
      return const EmptyState(
        icon: Icons.map_outlined,
        message: 'Belum ada pelanggan dengan koordinat',
        hint: 'Isi koordinat saat mendaftarkan pelanggan, atau minta admin melengkapinya.',
      );
    }
    final odpById = {for (final o in _odps) '${o['id']}': o};
    final points = [for (final c in _customers) _point(c)!];
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        initialCameraFit: points.length > 1 ? CameraFit.coordinates(coordinates: points, padding: const EdgeInsets.all(48), maxZoom: 17) : null,
        initialCenter: points.first,
        initialZoom: 16,
        interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
      ),
      children: [
        TileLayer(
          urlTemplate: _satellite
              ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
              : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          userAgentPackageName: 'id.my.salfa.technician_app',
          maxNativeZoom: _satellite ? 18 : 19,
        ),
        if (_showOdp)
          PolylineLayer(
            polylines: [
              for (final c in _customers)
                if (c['odpAssignment'] is Map && odpById['${(c['odpAssignment'] as Map)['odpId']}'] != null)
                  Polyline(
                    points: [_point(odpById['${(c['odpAssignment'] as Map)['odpId']}']!)!, _point(c)!],
                    strokeWidth: 2,
                    color: _odpColor,
                  ),
            ],
          ),
        MarkerLayer(
          markers: [
            if (_showOdp)
              for (final o in _odps)
                Marker(
                  point: _point(o)!,
                  width: 32,
                  height: 32,
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () {
                      final messenger = ScaffoldMessenger.of(context);
                      messenger.hideCurrentSnackBar();
                      messenger.showSnackBar(SnackBar(content: Text('${str(o['name'])}: ${o['usedPorts'] ?? 0}/${o['portCount'] ?? '-'} port terpakai')));
                    },
                    child: Center(child: SizedBox(width: 18, height: 18, child: _dot(_odpColor, shape: BoxShape.rectangle))),
                  ),
                ),
            for (final c in _customers)
              Marker(
                point: _point(c)!,
                width: 32,
                height: 32,
                child: Semantics(
                  button: true,
                  label: str(c['name'], str(c['username'])),
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CustomerDetailScreen(customer: c))),
                    child: Center(child: SizedBox(width: 16, height: 16, child: _dot(_toneOf(c)))),
                  ),
                ),
              ),
            if (_me != null) Marker(point: _me!, width: 20, height: 20, child: _dot(_meColor)),
          ],
        ),
        RichAttributionWidget(attributions: [TextSourceAttribution(_satellite ? 'Esri World Imagery' : 'OpenStreetMap contributors')]),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final ready = !_loading && _error == null && _customers.isNotEmpty;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Peta Pelanggan'),
        actions: [
          IconButton(
            tooltip: _satellite ? 'Peta jalan' : 'Citra satelit',
            icon: Icon(_satellite ? Icons.map_outlined : Icons.satellite_alt_rounded),
            onPressed: () => setState(() => _satellite = !_satellite),
          ),
          IconButton(
            tooltip: _showOdp ? 'Sembunyikan ODP' : 'Tampilkan ODP',
            icon: Icon(_showOdp ? Icons.device_hub_rounded : Icons.device_hub_outlined, color: _showOdp ? _odpColor : null),
            onPressed: () => setState(() => _showOdp = !_showOdp),
          ),
          IconButton(tooltip: 'Muat ulang', icon: const Icon(Icons.refresh_rounded), onPressed: _loading ? null : _load),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(child: _body()),
            if (ready)
              Padding(
                padding: const EdgeInsets.all(Gap.sm),
                child: Wrap(
                  spacing: Gap.md,
                  runSpacing: Gap.xs,
                  children: [
                    for (final (color, label) in const [(_online, 'Online'), (_offline, 'Offline / berhenti'), (_isolated, 'Isolir'), (_expired, 'Kedaluwarsa / diblokir')])
                      Row(mainAxisSize: MainAxisSize.min, children: [
                        SizedBox(width: 10, height: 10, child: DecoratedBox(decoration: BoxDecoration(color: color, shape: BoxShape.circle))),
                        const SizedBox(width: 6),
                        Text(label, style: const TextStyle(fontSize: 12)),
                      ]),
                  ],
                ),
              ),
          ],
        ),
      ),
      floatingActionButton: ready
          ? Padding(
              padding: const EdgeInsets.only(bottom: 56),
              child: FloatingActionButton.small(
                tooltip: 'Posisi saya',
                onPressed: _locating ? null : _locateMe,
                child: _locating ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.my_location_rounded),
              ),
            )
          : null,
    );
  }
}
