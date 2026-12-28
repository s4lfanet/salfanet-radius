import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

import '../../core/api/api_client.dart';
import '../../core/forms/field_spec.dart' show extractList;
import '../../core/location/route_launcher.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/state_views.dart';
import '../../core/guides/guides.dart';

/// Peta Jaringan: OLT, ODC, ODP, OTB / joint closure and customers that
/// have coordinates, with the cable path between them. Read-only; the
/// points are edited in the Jaringan menus. Mirrors the web's network map,
/// which reads the same endpoints.
class NetworkMapScreen extends StatefulWidget {
  const NetworkMapScreen({super.key});

  @override
  State<NetworkMapScreen> createState() => _NetworkMapScreenState();
}

enum _Kind { olt, odc, odp, node, router, customer }

const _kindLabel = {
  _Kind.router: 'Router',
  _Kind.olt: 'OLT',
  _Kind.odc: 'ODC',
  _Kind.odp: 'ODP',
  _Kind.node: 'OTB / JC',
  _Kind.customer: 'Pelanggan',
};

const _kindIcon = {
  _Kind.router: Icons.router_rounded,
  _Kind.olt: Icons.dns_rounded,
  _Kind.odc: Icons.hub_rounded,
  _Kind.odp: Icons.device_hub_rounded,
  _Kind.node: Icons.merge_type_rounded,
  _Kind.customer: Icons.home_rounded,
};

const _kindTone = {
  _Kind.router: Tone.danger,
  _Kind.olt: Tone.violet,
  _Kind.odc: Tone.accent,
  _Kind.odp: Tone.success,
  _Kind.node: Tone.primary,
  _Kind.customer: Tone.primary,
};

class _Point {
  _Point({required this.id, required this.kind, required this.name, required this.pos, required this.status, required this.rows, this.subtype, this.typePath, this.username});
  final String id;
  final _Kind kind;
  final String name;
  final LatLng pos;
  final String status;
  final String? subtype;
  /// Backend resource path for move/delete (olts/odcs/odps/otbs/joint-closures).
  /// Null for customers — their location is managed from the customer menu.
  final String? typePath;
  /// PPPoE username for customers — used to resolve the ONT in GenieACS.
  final String? username;
  final List<(String, String)> rows;
}

double? _num(dynamic v) {
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v);
  return null;
}

LatLng? _latLng(Map<String, dynamic> m) {
  final lat = _num(m['latitude']);
  final lng = _num(m['longitude']);
  if (lat == null || lng == null || (lat == 0 && lng == 0)) return null;
  if (lat.abs() > 90 || lng.abs() > 180) return null;
  return LatLng(lat, lng);
}

String _s(dynamic v) => v == null ? '' : v.toString();

class _NetworkMapScreenState extends State<NetworkMapScreen> {
  final _map = MapController();
  bool _loading = true;
  final List<String> _errors = [];
  List<_Point> _points = [];
  List<(LatLng, LatLng, _Kind)> _lines = [];
  final Set<_Kind> _shown = {..._Kind.values};
  bool _showLines = true;
  bool _satellite = false;
  LatLng? _me;
  bool _locating = false;
  // Move mode: tap the map to drop the selected point at a new position.
  _Point? _moving;
  LatLng? _movingPos;
  bool _savingMove = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<dynamic> _get(String path, String what) async {
    try {
      return await ApiClient.instance.get(path);
    } catch (e) {
      _errors.add('$what: ${e is ApiException ? e.message : 'gagal dimuat'}');
      return null;
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _errors.clear();
    });
    final res = await Future.wait([
      _get('/api/network/olts', 'OLT'),
      _get('/api/network/odcs', 'ODC'),
      _get('/api/network/odps', 'ODP'),
      _get('/api/network/otbs?limit=2000', 'OTB'),
      _get('/api/customers/with-location?limit=2000', 'Pelanggan'),
      _get('/api/network/joint-closures', 'Joint Closure'),
      _get('/api/network/routers', 'Router'),
    ]);
    if (!mounted) return;

    final points = <_Point>[];
    final byId = <String, _Point>{};
    final lines = <(LatLng, LatLng, _Kind)>[];
    void add(_Point p) {
      points.add(p);
      byId[p.id] = p;
    }

    final olts = extractList(res[0], listKey: 'olts');
    for (final o in olts) {
      final pos = _latLng(o);
      if (pos == null) continue;
      add(_Point(
        id: _s(o['id']),
        kind: _Kind.olt,
        name: _s(o['name']),
        pos: pos,
        status: _s(o['status']),
        typePath: 'olts',
        rows: [
          ('IP', _s(o['ipAddress'])),
          if (o['vendor'] != null) ('Vendor', '${_s(o['vendor'])} ${_s(o['model'])}'.trim()),
          ('ONU online', _s(o['onlineOnu'] ?? 0)),
          ('ONU offline', _s(o['offlineOnu'] ?? 0)),
        ],
      ));
    }
    final odcs = extractList(res[1], listKey: 'odcs');
    for (final o in odcs) {
      final pos = _latLng(o);
      if (pos == null) continue;
      add(_Point(
        id: _s(o['id']),
        kind: _Kind.odc,
        name: _s(o['name']),
        pos: pos,
        status: _s(o['status']),
        typePath: 'odcs',
        rows: [
          if (o['olt'] is Map) ('OLT', _s((o['olt'] as Map)['name'])),
          ('PON port', _s(o['ponPort'])),
          ('Jumlah port', _s(o['portCount'])),
        ],
      ));
    }
    final odps = extractList(res[2], listKey: 'odps');
    for (final o in odps) {
      final pos = _latLng(o);
      if (pos == null) continue;
      add(_Point(
        id: _s(o['id']),
        kind: _Kind.odp,
        name: _s(o['name']),
        pos: pos,
        status: _s(o['status']),
        typePath: 'odps',
        rows: [
          if (o['odc'] is Map) ('ODC', _s((o['odc'] as Map)['name'])),
          if (o['parentOdp'] is Map) ('ODP induk', _s((o['parentOdp'] as Map)['name'])),
          if (o['olt'] is Map) ('OLT', _s((o['olt'] as Map)['name'])),
          ('Jumlah port', _s(o['portCount'])),
        ],
      ));
    }
    // OTB and joint closures live in their own tables (the old network_nodes
    // table is no longer filled), same sources as the web Peta Jaringan.
    final otbs = extractList(res[3], listKey: 'otbs');
    final jcs = extractList(res[5], listKey: 'data');
    void addNode(Map<String, dynamic> n, String label, String typePath) {
      final pos = _latLng(n);
      if (pos == null) return;
      final name = _s(n['name']);
      add(_Point(
        id: _s(n['id']),
        kind: _Kind.node,
        subtype: label,
        typePath: typePath,
        name: name.isEmpty ? _s(n['code']) : name,
        pos: pos,
        status: _s(n['status']),
        rows: [
          if (_s(n['code']).isNotEmpty) ('Kode', _s(n['code'])),
          ('Jenis', label),
          if (n['olt'] is Map) ('OLT', _s((n['olt'] as Map)['name'])),
          if (_s(n['address']).isNotEmpty) ('Alamat', _s(n['address'])),
        ],
      ));
    }
    for (final n in otbs) {
      addNode(n, 'OTB', 'otbs');
    }
    for (final n in jcs) {
      addNode(n, 'Joint Closure', 'joint-closures');
    }
    final routers = extractList(res[6], listKey: 'routers');
    for (final r in routers) {
      final pos = _latLng(r);
      if (pos == null) continue;
      add(_Point(
        id: 'r:${_s(r['id'])}',
        kind: _Kind.router,
        name: _s(r['name']),
        pos: pos,
        status: r['isActive'] == false ? 'inactive' : 'active',
        rows: [
          if (_s(r['ipAddress']).isNotEmpty) ('IP', _s(r['ipAddress'])),
          if (_s(r['type']).isNotEmpty) ('Jenis', _s(r['type'])),
        ],
      ));
    }
    final customers = extractList(res[4], listKey: 'data');
    for (final c in customers) {
      final pos = _latLng(c);
      if (pos == null) continue;
      final p = _Point(
        id: 'c:${_s(c['id'])}',
        kind: _Kind.customer,
        name: _s(c['name']).isEmpty ? _s(c['username']) : _s(c['name']),
        pos: pos,
        // Akun aktif yang PPPoE-nya putus tampil offline (abu-abu).
        status: _s(c['status']) == 'active' && c['isOnline'] == false ? 'offline' : _s(c['status']),
        username: _s(c['username']).isEmpty ? null : _s(c['username']),
        rows: [
          ('Username', _s(c['username'])),
          ('Paket', _s(c['pppoe_profiles'])),
          ('Speed', _s(c['speed'])),
          if (_s(c['odpName']).isNotEmpty) ('ODP', _s(c['odpName'])),
          if (_s(c['address']).isNotEmpty) ('Alamat', _s(c['address'])),
        ],
      );
      add(p);
      final odp = c['odpCoordinates'];
      if (odp is Map) {
        final to = _latLng(Map<String, dynamic>.from(odp));
        if (to != null) lines.add((pos, to, _Kind.customer));
      }
    }

    // Relations come from the parent columns (same as the web map):
    // OTB → OLT, ODC → OTB / OLT, ODP → parent ODP / ODC / OLT.
    for (final o in otbs) {
      final from = byId[_s(o['id'])];
      final to = byId[_s(o['oltId'])];
      if (from != null && to != null) lines.add((from.pos, to.pos, _Kind.node));
    }
    for (final o in odcs) {
      final from = byId[_s(o['id'])];
      final to = byId[_s(o['otbId'])] ?? byId[_s(o['oltId'])];
      if (from != null && to != null) lines.add((from.pos, to.pos, _Kind.odc));
    }
    for (final o in odps) {
      final from = byId[_s(o['id'])];
      final to = byId[_s(o['parentOdpId'])] ?? byId[_s(o['odcId'])] ?? byId[_s(o['oltId'])];
      if (from != null && to != null) lines.add((from.pos, to.pos, _Kind.odp));
    }

    setState(() {
      _points = points;
      _lines = lines;
      _loading = false;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => _fitAll());
  }

  List<_Point> get _visible => _points.where((p) => _shown.contains(p.kind)).toList();

  void _fitAll() {
    final pts = _visible.map((p) => p.pos).toList();
    if (pts.isEmpty) return;
    try {
      if (pts.length == 1) {
        _map.move(pts.first, 16);
      } else {
        _map.fitCamera(CameraFit.coordinates(coordinates: pts, padding: const EdgeInsets.fromLTRB(40, 120, 40, 40), maxZoom: 17));
      }
    } catch (_) {
      // Map not laid out yet.
    }
  }

  Future<void> _locateMe() async {
    setState(() => _locating = true);
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        throw Exception('Izin lokasi ditolak.');
      }
      final pos = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 20)));
      final me = LatLng(pos.latitude, pos.longitude);
      if (!mounted) return;
      setState(() => _me = me);
      _map.move(me, 17);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e is TimeoutException ? 'Lokasi belum didapat. Coba di tempat terbuka.' : e.toString().replaceFirst('Exception: ', ''))));
      }
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  void _startMove(_Point p) => setState(() {
        _moving = p;
        _movingPos = null;
      });

  Future<void> _saveMove() async {
    final p = _moving;
    final pos = _movingPos;
    if (p == null || pos == null || p.typePath == null) return;
    setState(() => _savingMove = true);
    try {
      await ApiClient.instance.put(
        '/api/network/${p.typePath}/${p.id}',
        data: {'latitude': pos.latitude, 'longitude': pos.longitude},
      );
      if (!mounted) return;
      setState(() {
        _moving = null;
        _movingPos = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Posisi titik diperbarui')));
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e is ApiException ? e.message : 'Gagal memindahkan titik')),
        );
      }
    } finally {
      if (mounted) setState(() => _savingMove = false);
    }
  }

  Future<void> _confirmDelete(_Point p) async {
    if (p.typePath == null) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hapus titik ini?'),
        content: Text('"${p.name}" akan dihapus permanen dari jaringan.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Batal')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Theme.of(ctx).colorScheme.error),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await ApiClient.instance.delete('/api/network/${p.typePath}/${p.id}');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Titik dihapus')));
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e is ApiException ? e.message : 'Gagal menghapus titik')),
        );
      }
    }
  }

  Color _statusColor(BuildContext context, _Point p) {
    if (p.kind == _Kind.customer && p.status == 'offline') return context.tone(Tone.neutral);
    switch (p.status.toLowerCase()) {
      case 'active':
      case 'online':
        return context.tone(_kindTone[p.kind]!);
      case 'isolated':
      case 'maintenance':
        return context.tone(Tone.warning);
      case 'stop':
      case 'blocked':
      case 'damaged':
      case 'offline':
        return context.tone(Tone.danger);
      default:
        return context.tone(Tone.neutral);
    }
  }

  void _openPoint(_Point p) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) {
        final text = Theme.of(ctx).textTheme;
        final muted = Theme.of(ctx).colorScheme.onSurfaceVariant;
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(_kindIcon[p.kind], color: _statusColor(ctx, p)),
                    const SizedBox(width: 10),
                    Expanded(child: Text(p.name.isEmpty ? '-' : p.name, style: text.titleMedium)),
                  ],
                ),
                const SizedBox(height: 4),
                Text('${p.subtype ?? _kindLabel[p.kind]} · ${p.status.isEmpty ? '-' : p.status}', style: text.bodySmall?.copyWith(color: muted)),
                const SizedBox(height: 12),
                for (final (k, v) in p.rows)
                  if (v.trim().isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 3),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(width: 110, child: Text(k, style: text.bodySmall?.copyWith(color: muted))),
                          Expanded(child: Text(v, style: text.bodyMedium)),
                        ],
                      ),
                    ),
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  child: Row(
                    children: [
                      SizedBox(width: 110, child: Text('Koordinat', style: text.bodySmall?.copyWith(color: muted))),
                      Expanded(
                        child: Text('${p.pos.latitude.toStringAsFixed(6)}, ${p.pos.longitude.toStringAsFixed(6)}', style: text.bodyMedium),
                      ),
                    ],
                  ),
                ),
                if (p.username != null) _OntSection(username: p.username!),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: () => openRouteTo(context, p.pos.latitude, p.pos.longitude),
                    icon: const Icon(Icons.directions_rounded),
                    label: const Text('Petunjuk arah'),
                  ),
                ),
                if (p.typePath != null) ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () {
                            Navigator.pop(ctx);
                            _startMove(p);
                          },
                          icon: const Icon(Icons.open_with_rounded),
                          label: const Text('Pindahkan'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () {
                            Navigator.pop(ctx);
                            _confirmDelete(p);
                          },
                          icon: Icon(Icons.delete_outline_rounded, color: Theme.of(ctx).colorScheme.error),
                          label: Text('Hapus', style: TextStyle(color: Theme.of(ctx).colorScheme.error)),
                          style: OutlinedButton.styleFrom(
                            side: BorderSide(color: Theme.of(ctx).colorScheme.error.withValues(alpha: 0.4)),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _marker(BuildContext context, _Point p) {
    final color = _statusColor(context, p);
    if (p.kind == _Kind.customer) {
      return GestureDetector(
        onTap: () => _openPoint(p),
        child: Container(
          decoration: BoxDecoration(
            color: color,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 2),
            boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 3)],
          ),
        ),
      );
    }
    return GestureDetector(
      onTap: () => _openPoint(p),
      child: Container(
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 2),
          boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 4)],
        ),
        child: Icon(_kindIcon[p.kind], color: Colors.white, size: 18),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final visible = _visible;
    final counts = {for (final k in _Kind.values) k: _points.where((p) => p.kind == k).length};
    final lineColor = scheme.primary.withValues(alpha: 0.55);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Peta Jaringan'),
        actions: [
          const GuideAction(),
          IconButton(
            tooltip: _satellite ? 'Peta jalan' : 'Citra satelit',
            icon: Icon(_satellite ? Icons.map_outlined : Icons.satellite_alt_rounded),
            onPressed: () => setState(() => _satellite = !_satellite),
          ),
          IconButton(
            tooltip: _showLines ? 'Sembunyikan jalur kabel' : 'Tampilkan jalur kabel',
            icon: Icon(Icons.cable_rounded, color: _showLines ? null : scheme.onSurfaceVariant.withValues(alpha: 0.5)),
            onPressed: () => setState(() => _showLines = !_showLines),
          ),
          IconButton(tooltip: 'Muat ulang', icon: const Icon(Icons.refresh_rounded), onPressed: _loading ? null : _load),
        ],
      ),
      body: Stack(
        children: [
          FlutterMap(
            mapController: _map,
            options: MapOptions(
              initialCenter: const LatLng(-2.5, 118),
              initialZoom: 5,
              interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
              // While a point is being moved, a map tap sets its new position.
              onTap: _moving == null ? null : (_, latlng) => setState(() => _movingPos = latlng),
            ),
            children: [
              // Same tile sources as the web map.
              if (_satellite)
                TileLayer(
                  urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                  userAgentPackageName: 'id.my.salfa.admin_app',
                  maxNativeZoom: 18,
                )
              else
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'id.my.salfa.admin_app',
                  maxNativeZoom: 19,
                ),
              if (_showLines)
                PolylineLayer(
                  polylines: [
                    for (final (a, b, kind) in _lines)
                      if (_shown.contains(kind))
                        Polyline(
                          points: [a, b],
                          strokeWidth: kind == _Kind.customer ? 1.5 : 3,
                          color: kind == _Kind.customer ? lineColor.withValues(alpha: 0.35) : lineColor,
                        ),
                  ],
                ),
              MarkerLayer(
                markers: [
                  for (final p in visible.where((p) => p.kind == _Kind.customer))
                    Marker(point: p.pos, width: 16, height: 16, child: _marker(context, p)),
                  for (final p in visible.where((p) => p.kind != _Kind.customer))
                    Marker(point: p.pos, width: 34, height: 34, child: _marker(context, p)),
                  if (_moving != null && _movingPos != null)
                    Marker(
                      point: _movingPos!,
                      width: 40,
                      height: 40,
                      child: Container(
                        decoration: BoxDecoration(
                          color: scheme.primary.withValues(alpha: 0.85),
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                          boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 6)],
                        ),
                        child: Icon(_kindIcon[_moving!.kind], color: Colors.white, size: 18),
                      ),
                    ),
                  if (_me != null)
                    Marker(
                      point: _me!,
                      width: 22,
                      height: 22,
                      child: Container(
                        decoration: BoxDecoration(
                          color: scheme.primary,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 3),
                          boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 4)],
                        ),
                      ),
                    ),
                ],
              ),
              RichAttributionWidget(attributions: [TextSourceAttribution(_satellite ? 'Esri World Imagery' : 'OpenStreetMap contributors')]),
            ],
          ),
          // Filter by kind, with counts.
          Positioned(
            left: 0,
            right: 0,
            top: 8,
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Row(
                children: [
                  for (final k in _Kind.values)
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: FilterChip(
                        avatar: Icon(_kindIcon[k], size: 16, color: context.tone(_kindTone[k]!)),
                        label: Text('${_kindLabel[k]} ${counts[k]}'),
                        selected: _shown.contains(k),
                        showCheckmark: false,
                        backgroundColor: scheme.surface,
                        selectedColor: scheme.secondaryContainer,
                        elevation: 2,
                        onSelected: (on) => setState(() => on ? _shown.add(k) : _shown.remove(k)),
                      ),
                    ),
                ],
              ),
            ),
          ),
          if (_loading) const Positioned(left: 0, right: 0, top: 0, child: LinearProgressIndicator()),
          if (!_loading && _points.isEmpty)
            Positioned.fill(
              child: ColoredBox(
                color: scheme.surface.withValues(alpha: 0.9),
                child: _errors.isNotEmpty
                    ? ErrorView(message: _errors.join('\n'), onRetry: _load)
                    : const EmptyState(
                        icon: Icons.map_outlined,
                        message: 'Belum ada titik di peta',
                        hint: 'Isi koordinat OLT, ODC, ODP atau pelanggan agar muncul di sini.',
                      ),
              ),
            ),
          // Move-mode bar: instruction + cancel/save for the tapped position.
          if (_moving != null)
            Positioned(
              left: 12,
              right: 12,
              bottom: 12,
              child: Material(
                color: scheme.surface,
                elevation: 6,
                borderRadius: BorderRadius.circular(12),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  child: Row(
                    children: [
                      Icon(Icons.open_with_rounded, color: scheme.primary, size: 20),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _movingPos == null
                              ? 'Ketuk peta untuk posisi baru "${_moving!.name}"'
                              : 'Simpan posisi baru "${_moving!.name}"?',
                          style: const TextStyle(fontSize: 13),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      TextButton(
                        onPressed: () => setState(() {
                          _moving = null;
                          _movingPos = null;
                        }),
                        child: const Text('Batal'),
                      ),
                      const SizedBox(width: 4),
                      FilledButton(
                        onPressed: (_movingPos == null || _savingMove) ? null : _saveMove,
                        child: _savingMove
                            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                            : const Text('Simpan'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          if (!_loading && _points.isNotEmpty && _errors.isNotEmpty && _moving == null)
            Positioned(
              left: 12,
              right: 12,
              bottom: 12,
              child: Material(
                color: scheme.errorContainer,
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.all(10),
                  child: Text('Sebagian data tidak tampil:\n${_errors.join('\n')}', style: TextStyle(color: scheme.onErrorContainer, fontSize: 12)),
                ),
              ),
            ),
        ],
      ),
      floatingActionButton: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          FloatingActionButton.small(
            heroTag: 'fit',
            tooltip: 'Tampilkan semua titik',
            onPressed: _fitAll,
            child: const Icon(Icons.zoom_out_map_rounded),
          ),
          const SizedBox(height: 10),
          FloatingActionButton.small(
            heroTag: 'me',
            tooltip: 'Lokasi saya',
            onPressed: _locating ? null : _locateMe,
            child: _locating
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.my_location_rounded),
          ),
        ],
      ),
    );
  }
}

/// Live ONT section for PPPoE customers — resolves the GenieACS device by
/// PPPoE username (same endpoint the web unified map popup uses).
class _OntSection extends StatefulWidget {
  const _OntSection({required this.username});
  final String username;

  @override
  State<_OntSection> createState() => _OntSectionState();
}

class _OntSectionState extends State<_OntSection> {
  Map<String, dynamic>? _dev;
  bool _loading = true;
  bool _none = false;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    try {
      final res = await ApiClient.instance.get(
        '/api/genieacs/device-by-username?username=${Uri.encodeComponent(widget.username)}',
      );
      if (!mounted) return;
      final dev = res is Map && res['device'] is Map ? Map<String, dynamic>.from(res['device'] as Map) : null;
      setState(() {
        _dev = dev;
        _none = dev == null;
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_none) return const SizedBox.shrink();
    final text = Theme.of(context).textTheme;
    final muted = Theme.of(context).colorScheme.onSurfaceVariant;
    final scheme = Theme.of(context).colorScheme;

    Widget row(String k, String? v, {Color? valueColor}) {
      if (v == null || v.trim().isEmpty || v == '-') return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(width: 110, child: Text(k, style: text.bodySmall?.copyWith(color: muted))),
            Expanded(child: Text(v, style: text.bodyMedium?.copyWith(color: valueColor))),
          ],
        ),
      );
    }

    final online = _dev?['online'] == true;
    final rx = _dev?['rxDbm'] is num ? (_dev!['rxDbm'] as num).toDouble() : null;
    final rxColor = rx == null
        ? null
        : rx >= -25
            ? context.tone(Tone.success)
            : rx >= -28
                ? context.tone(Tone.warning)
                : context.tone(Tone.danger);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 10),
        Divider(color: scheme.outlineVariant, height: 1),
        const SizedBox(height: 8),
        Text('Perangkat ONT (GenieACS)', style: text.labelSmall?.copyWith(color: muted, letterSpacing: 0.6, fontWeight: FontWeight.w600)),
        if (_loading) ...[
          const SizedBox(height: 8),
          const SizedBox(height: 14, width: 14, child: CircularProgressIndicator(strokeWidth: 2)),
        ],
        if (_dev != null) ...[
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 3),
            child: Row(
              children: [
                SizedBox(width: 110, child: Text('Status ONT', style: text.bodySmall?.copyWith(color: muted))),
                Icon(Icons.circle, size: 8, color: online ? context.tone(Tone.success) : context.tone(Tone.danger)),
                const SizedBox(width: 6),
                Text(online ? 'Online' : 'Offline', style: text.bodyMedium?.copyWith(color: online ? context.tone(Tone.success) : context.tone(Tone.danger), fontWeight: FontWeight.w600)),
              ],
            ),
          ),
          row('ONT', [_s(_dev!['manufacturer']), _s(_dev!['model'])].where((s) => s.isNotEmpty).join(' ')),
          row('Serial', _s(_dev!['serialNumber'])),
          row('PPPoE IP', _s(_dev!['ipAddress'])),
          row('RX Power', _s(_dev!['rxPower']), valueColor: rxColor),
          row('TX Power', _s(_dev!['txPower']).isEmpty ? null : '${_s(_dev!['txPower'])} dBm'),
          row('Suhu', _s(_dev!['temperature']).isEmpty ? null : '${_s(_dev!['temperature'])}°C'),
          row('Uptime', _s(_dev!['uptime'])),
          row('PON', _s(_dev!['ponMode'])),
          row('SSID', _s(_dev!['ssid'])),
          row('WiFi Client', _s(_dev!['wifiClients'])),
          row('Inform', _dev!['lastInform'] != null ? _s(_dev!['lastInform']).replaceAll('T', ' ').split('.').first : null),
        ],
      ],
    );
  }
}
