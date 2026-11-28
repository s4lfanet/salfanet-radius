import 'package:esc_pos_utils_plus/esc_pos_utils_plus.dart';
import 'package:flutter/material.dart';
import 'package:print_bluetooth_thermal/print_bluetooth_thermal.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../core/api/api_client.dart';
import '../../core/branding/company_brand.dart';
import '../../core/formatters.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/dialogs.dart';

/// Data kuitansi satu pembayaran yang ditagih kolektor.
class ReceiptData {
  const ReceiptData({
    required this.invoiceNumber,
    required this.customerName,
    required this.amount,
    this.username,
    this.customerId,
    this.method,
    this.paidAt,
    this.address,
    this.profileName,
  });
  final String invoiceNumber;
  final String customerName;
  final num amount;
  final String? username;
  final String? customerId;
  final String? method;
  final DateTime? paidAt;
  final String? address;
  final String? profileName;
}

/// Sheet cetak kuitansi ke printer thermal Bluetooth 58/80 mm (teks polos ESC/POS).
Future<void> showReceiptPrintSheet(BuildContext context, ReceiptData data) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _ReceiptSheet(data: data),
  );
}

class _ReceiptSheet extends StatefulWidget {
  const _ReceiptSheet({required this.data});
  final ReceiptData data;

  @override
  State<_ReceiptSheet> createState() => _ReceiptSheetState();
}

class _ReceiptSheetState extends State<_ReceiptSheet> {
  static String? _lastMac;
  static String _lastPaper = '58';

  String _paper = _lastPaper;
  List<BluetoothInfo> _devices = [];
  String? _mac;
  bool _loadingDev = false;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _mac = _lastMac;
  }

  /// Minta izin Bluetooth, cek printer terpasang, lalu tampilkan daftar pilihan (atau penjelasan kalau kosong).
  Future<void> _loadDevices() async {
    if (_loadingDev) return;
    setState(() {
      _loadingDev = true;
      _error = null;
    });
    String? problem;
    var needSettings = false;
    List<BluetoothInfo> list = [];
    try {
      final perm = await Permission.bluetoothConnect.request();
      if (!perm.isGranted && !perm.isLimited) {
        problem = 'Aplikasi belum diizinkan mengakses Bluetooth. Izinkan "Perangkat di sekitar" agar printer thermal bisa dipilih.';
        needSettings = perm.isPermanentlyDenied;
      } else if (!await PrintBluetoothThermal.bluetoothEnabled) {
        problem = 'Bluetooth HP sedang mati. Nyalakan Bluetooth, lalu tekan Cari printer lagi.';
      } else {
        list = await PrintBluetoothThermal.pairedBluetooths;
        if (list.isEmpty) {
          problem = 'Belum ada printer yang dipasangkan.\n\nNyalakan printer thermal, buka Pengaturan Bluetooth di HP, pasangkan printernya (PIN biasanya 0000 atau 1234), lalu kembali ke sini.';
        }
      }
    } catch (_) {
      problem = 'Daftar Bluetooth tidak bisa dibaca. Pastikan izin Bluetooth sudah diberikan.';
      needSettings = true;
    }
    if (!mounted) return;
    setState(() {
      _loadingDev = false;
      _devices = list;
    });
    if (problem != null) {
      final open = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          icon: const Icon(Icons.bluetooth_disabled_rounded),
          title: const Text('Printer belum tersedia'),
          content: Text(problem!),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Tutup')),
            if (needSettings) FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Buka pengaturan')),
          ],
        ),
      );
      if (open == true) await openAppSettings();
      return;
    }
    final picked = await showDialog<String>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: const Text('Pilih printer'),
        children: [
          for (final d in list)
            SimpleDialogOption(
              onPressed: () => Navigator.pop(ctx, d.macAdress),
              child: Row(
                children: [
                  Icon(d.macAdress == _mac ? Icons.radio_button_checked : Icons.radio_button_off, size: 20),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(d.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                        Text(d.macAdress, style: const TextStyle(fontSize: 11.5)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
    if (picked != null && mounted) setState(() => _mac = picked);
  }

  String _methodLabel(String? m) => switch (m) {
    'cash' => 'Tunai',
    'transfer' => 'Transfer bank',
    null || '' => '-',
    final other => other,
  };

  Future<List<int>> _receiptBytes() async {
    final d = widget.data;
    final profile = await CapabilityProfile.load();
    final gen = Generator(_paper == '58' ? PaperSize.mm58 : PaperSize.mm80, profile);
    const center = PosStyles(align: PosAlign.center);
    final out = <int>[...gen.reset()];
    final company = CompanyBrand.instance.name;
    if (company != null && company.isNotEmpty) {
      out.addAll(gen.text(company, styles: const PosStyles(align: PosAlign.center, bold: true, height: PosTextSize.size2)));
    }
    out.addAll(gen.text('KUITANSI PEMBAYARAN', styles: const PosStyles(align: PosAlign.center, bold: true)));
    out.addAll(gen.hr());
    void row(String label, String? value) {
      if (value == null || value.trim().isEmpty) return;
      out.addAll(gen.row([
        PosColumn(text: label, width: 4),
        PosColumn(text: value, width: 8, styles: const PosStyles(align: PosAlign.right)),
      ]));
    }

    row('No', d.invoiceNumber);
    row('Tanggal', formatDateTime(d.paidAt ?? DateTime.now()));
    row('Pelanggan', d.customerName);
    row('Username', d.username);
    row('ID', d.customerId);
    row('Paket', d.profileName);
    row('Metode', _methodLabel(d.method));
    if (d.address != null && d.address!.trim().isNotEmpty) {
      out.addAll(gen.text(d.address!.trim()));
    }
    out.addAll(gen.hr());
    out.addAll(gen.text('TOTAL', styles: center));
    out.addAll(gen.text(formatCurrency(d.amount), styles: const PosStyles(align: PosAlign.center, bold: true, height: PosTextSize.size2, width: PosTextSize.size2)));
    out.addAll(gen.hr());
    out.addAll(gen.text('LUNAS', styles: const PosStyles(align: PosAlign.center, bold: true)));
    out.addAll(gen.text('Terima kasih', styles: center));
    out.addAll(gen.feed(2));
    out.addAll(gen.cut());
    return out;
  }

  Future<void> _print() async {
    if (_mac == null) {
      setState(() => _error = 'Pilih printer Bluetooth dulu.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      _lastMac = _mac;
      _lastPaper = _paper;
      final bytes = await _receiptBytes();
      final ok = await PrintBluetoothThermal.connect(macPrinterAddress: _mac!);
      if (!ok) throw ApiException('Tidak bisa terhubung ke printer. Pastikan printer menyala dan dekat.');
      try {
        final sent = await PrintBluetoothThermal.writeBytes(bytes);
        if (!sent) throw ApiException('Data gagal dikirim ke printer.');
      } finally {
        await PrintBluetoothThermal.disconnect;
      }
      if (mounted) showToast(context, 'Kuitansi dikirim ke printer');
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (e) {
      if (mounted) setState(() => _error = 'Gagal mencetak: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final d = widget.data;
    final inset = MediaQuery.viewPaddingOf(context).bottom;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(Gap.page, Gap.md, Gap.page, inset + Gap.page),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text('Cetak Kuitansi', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          const SizedBox(height: 2),
          Text('${d.customerName} · ${formatCurrency(d.amount)}', style: TextStyle(fontSize: 12.5, color: c.onSurfaceVariant)),
          const SizedBox(height: Gap.lg),
          SegmentedButton<String>(
            showSelectedIcon: false,
            segments: const [ButtonSegment(value: '58', label: Text('Kertas 58 mm')), ButtonSegment(value: '80', label: Text('Kertas 80 mm'))],
            selected: {_paper},
            onSelectionChanged: (s) => setState(() => _paper = s.first),
          ),
          const SizedBox(height: Gap.md),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48), alignment: Alignment.centerLeft),
            onPressed: _loadingDev ? null : _loadDevices,
            icon: _loadingDev ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.bluetooth_searching_rounded, size: 20),
            label: Text(
              _mac == null ? 'Pilih printer Bluetooth' : 'Printer: ${_devices.where((x) => x.macAdress == _mac).map((x) => x.name).firstOrNull ?? _mac}',
              overflow: TextOverflow.ellipsis,
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: Gap.md),
            Text(_error!, style: TextStyle(color: context.tone(Tone.danger), fontWeight: FontWeight.w600)),
          ],
          const SizedBox(height: Gap.lg),
          FilledButton.icon(
            onPressed: _busy ? null : _print,
            icon: _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.print_rounded, size: 20),
            label: Text(_busy ? 'Mencetak…' : 'Cetak'),
          ),
        ],
      ),
    );
  }
}
