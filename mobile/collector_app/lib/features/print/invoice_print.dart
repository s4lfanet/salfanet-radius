import 'package:esc_pos_utils_plus/esc_pos_utils_plus.dart';
import 'package:flutter/material.dart';
import 'package:pdf/pdf.dart' show PdfPageFormat;
import 'package:permission_handler/permission_handler.dart';
import 'package:print_bluetooth_thermal/print_bluetooth_thermal.dart';
import 'package:printing/printing.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart' show InvoicePrintData, invoiceA4Html, invoiceReceiptBytes, invoiceThermalHtml, invoiceWhatsAppText, waNumber;

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/dialogs.dart';

enum _Mode { a4, thermal, bluetooth }

const _options = <(_Mode, String, IconData, String)>[
  (_Mode.a4, 'Printer biasa (A4)', Icons.description_outlined, 'Invoice lengkap ukuran normal'),
  (_Mode.thermal, 'Struk thermal 80 mm', Icons.receipt_long_outlined, 'Lewat dialog cetak HP'),
  (_Mode.bluetooth, 'Thermal Bluetooth', Icons.bluetooth_rounded, 'Langsung ke printer 58 atau 80 mm'),
];

/// Sheet cetak tagihan: printer biasa (A4), struk thermal 80 mm lewat dialog cetak,
/// atau printer thermal Bluetooth. Isinya sama dengan cetak di web.
Future<void> showInvoicePrintSheet(BuildContext context, {required String invoiceId}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _InvoicePrintSheet(invoiceId: invoiceId),
  );
}

/// Buka WhatsApp pengguna dengan pesan berisi seluruh isi invoice, ditujukan ke nomor pelanggan.
/// Dikirim manual dari WhatsApp sendiri, tidak lewat gateway server.
Future<void> openInvoiceWhatsApp(BuildContext context, {required String invoiceId}) async {
  final messenger = ScaffoldMessenger.of(context);
  void toast(String m) => messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(m)));
  try {
    final res = await ApiClient.instance.get('/api/invoices/$invoiceId/pdf');
    final data = res is Map ? res['data'] : null;
    if (data is! Map) throw ApiException('Data tagihan tidak ditemukan.');
    final d = InvoicePrintData.fromJson(data.cast<String, dynamic>());
    final number = waNumber(d.customerPhone ?? '');
    if (number.isEmpty) {
      toast('Nomor telepon pelanggan belum diisi.');
      return;
    }
    final uri = Uri.parse('https://wa.me/$number?text=${Uri.encodeComponent(invoiceWhatsAppText(d))}');
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) toast('WhatsApp tidak bisa dibuka di HP ini.');
  } on ApiException catch (e) {
    toast(e.message);
  } catch (_) {
    toast('Pesan WhatsApp tidak bisa disiapkan. Cek koneksi lalu coba lagi.');
  }
}

class _InvoicePrintSheet extends StatefulWidget {
  const _InvoicePrintSheet({required this.invoiceId});
  final String invoiceId;

  @override
  State<_InvoicePrintSheet> createState() => _InvoicePrintSheetState();
}

class _InvoicePrintSheetState extends State<_InvoicePrintSheet> {
  static String? _lastMac;
  static String _lastPaper = '58';

  InvoicePrintData? _data;
  String? _loadError;
  _Mode _mode = _Mode.a4;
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
    _load();
  }

  Future<void> _load() async {
    setState(() => _loadError = null);
    try {
      final res = await ApiClient.instance.get('/api/invoices/${widget.invoiceId}/pdf');
      final data = res is Map ? res['data'] : null;
      if (data is! Map) throw ApiException('Data tagihan tidak ditemukan.');
      if (mounted) setState(() => _data = InvoicePrintData.fromJson(data.cast<String, dynamic>()));
    } on ApiException catch (e) {
      if (mounted) setState(() => _loadError = e.message);
    } catch (_) {
      if (mounted) setState(() => _loadError = 'Data tagihan tidak bisa dimuat. Cek koneksi lalu coba lagi.');
    }
  }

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
        problem = 'Bluetooth HP sedang mati. Nyalakan Bluetooth, lalu tekan Pilih printer lagi.';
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

  Future<void> _print() async {
    final d = _data;
    if (d == null) return;
    if (_mode == _Mode.bluetooth && _mac == null) {
      setState(() => _error = 'Pilih printer Bluetooth dulu.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      switch (_mode) {
        case _Mode.a4:
          await Printing.layoutPdf(
            name: 'Invoice ${d.number}',
            format: PdfPageFormat.a4,
            onLayout: (format) => Printing.convertHtml(format: format, html: invoiceA4Html(d)),
          );
        case _Mode.thermal:
          await Printing.layoutPdf(
            name: 'Struk ${d.number}',
            format: PdfPageFormat(80 * PdfPageFormat.mm, 200 * PdfPageFormat.mm, marginAll: 0),
            onLayout: (format) => Printing.convertHtml(format: format, html: invoiceThermalHtml(d, cashier: 'Kolektor')),
          );
        case _Mode.bluetooth:
          _lastMac = _mac;
          _lastPaper = _paper;
          final profile = await CapabilityProfile.load();
          final gen = Generator(_paper == '58' ? PaperSize.mm58 : PaperSize.mm80, profile);
          final bytes = invoiceReceiptBytes(gen, d, columns: _paper == '58' ? 32 : 48);
          final ok = await PrintBluetoothThermal.connect(macPrinterAddress: _mac!);
          if (!ok) throw ApiException('Tidak bisa terhubung ke printer. Pastikan printer menyala dan dekat.');
          try {
            final sent = await PrintBluetoothThermal.writeBytes(bytes);
            if (!sent) throw ApiException('Data gagal dikirim ke printer.');
          } finally {
            await PrintBluetoothThermal.disconnect;
          }
          if (mounted) showToast(context, 'Struk dikirim ke printer');
      }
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
    final d = _data;
    final inset = MediaQuery.viewPaddingOf(context).bottom;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(Gap.page, Gap.md, Gap.page, inset + Gap.page),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text('Cetak Tagihan', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          const SizedBox(height: 2),
          Text(
            d == null ? 'Memuat data tagihan…' : '${d.number} · ${d.amountFormatted}',
            style: TextStyle(fontSize: 12.5, color: c.onSurfaceVariant),
          ),
          const SizedBox(height: Gap.lg),
          if (_loadError != null) ...[
            Text(_loadError!, style: TextStyle(color: context.tone(Tone.danger), fontWeight: FontWeight.w600)),
            const SizedBox(height: Gap.md),
            OutlinedButton.icon(onPressed: _load, icon: const Icon(Icons.refresh_rounded, size: 20), label: const Text('Coba lagi')),
          ] else if (d == null)
            const Padding(padding: EdgeInsets.all(Gap.lg), child: Center(child: CircularProgressIndicator()))
          else ...[
            for (final o in _options)
              ListTile(
                contentPadding: EdgeInsets.zero,
                selected: _mode == o.$1,
                leading: Icon(o.$3),
                title: Text(o.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(o.$4),
                trailing: _mode == o.$1 ? const Icon(Icons.check_circle_rounded) : null,
                onTap: () => setState(() {
                  _mode = o.$1;
                  _error = null;
                }),
              ),
            if (_mode == _Mode.bluetooth) ...[
              const SizedBox(height: Gap.sm),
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
            ],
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
        ],
      ),
    );
  }
}
