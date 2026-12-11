import 'package:esc_pos_utils_plus/esc_pos_utils_plus.dart';

/// Data cetak satu tagihan, sama dengan respons `GET /api/invoices/{id}/pdf`
/// yang dipakai halaman web untuk cetak standar, thermal, dan Bluetooth.
class InvoicePrintData {
  const InvoicePrintData({
    required this.companyName,
    required this.number,
    required this.date,
    required this.dueDate,
    required this.status,
    required this.customerName,
    required this.amountFormatted,
    this.companyAddress,
    this.companyPhone,
    this.companyEmail,
    this.logo,
    this.poweredBy,
    this.bankAccounts = const [],
    this.paidAt,
    this.customerId,
    this.customerPhone,
    this.username,
    this.area,
    this.items = const [],
    this.fees = const [],
    this.taxBase,
    this.taxRate,
    this.taxAmount,
    this.paymentLink,
    this.paidVia,
  });

  final String companyName;
  final String? companyAddress;
  final String? companyPhone;
  final String? companyEmail;
  final String? logo;
  final String? poweredBy;
  final List<({String bank, String number, String name})> bankAccounts;
  final String number;
  final String date;
  final String dueDate;
  final String? paidAt;
  final String status;
  final String customerName;
  final String? customerId;
  final String? customerPhone;
  final String? username;
  final String? area;
  final List<({String description, num quantity, num price, num total})> items;
  final List<({String name, num amount})> fees;
  final num? taxBase;
  final num? taxRate;
  final num? taxAmount;
  final String amountFormatted;
  final String? paymentLink;
  final String? paidVia;

  bool get isPaid => status.toUpperCase() == 'PAID';
  bool get hasTax => taxBase != null && taxRate != null && taxAmount != null;

  static String? _s(Object? v) {
    final s = v?.toString().trim();
    return (s == null || s.isEmpty) ? null : s;
  }

  static num _n(Object? v) => v is num ? v : num.tryParse('$v') ?? 0;

  factory InvoicePrintData.fromJson(Map<String, dynamic> json) {
    Map<String, dynamic> m(Object? v) => v is Map ? v.cast<String, dynamic>() : const {};
    List<Map<String, dynamic>> list(Object? v) => v is List ? [for (final e in v) if (e is Map) e.cast<String, dynamic>()] : const [];
    final company = m(json['company']);
    final invoice = m(json['invoice']);
    final customer = m(json['customer']);
    final tax = m(json['tax']);
    return InvoicePrintData(
      companyName: _s(company['name']) ?? 'SALFANET RADIUS',
      companyAddress: _s(company['address']),
      companyPhone: _s(company['phone']),
      companyEmail: _s(company['email']),
      logo: _s(company['logo']),
      poweredBy: _s(company['poweredBy']),
      bankAccounts: [
        for (final b in list(company['bankAccounts'])) (bank: _s(b['bankName']) ?? '', number: _s(b['accountNumber']) ?? '', name: _s(b['accountName']) ?? ''),
      ],
      number: _s(invoice['number']) ?? '-',
      date: _s(invoice['date']) ?? '-',
      dueDate: _s(invoice['dueDate']) ?? '-',
      paidAt: _s(invoice['paidAt']),
      status: _s(invoice['status']) ?? 'PENDING',
      customerName: _s(customer['name']) ?? 'Customer',
      customerId: _s(customer['customerId']),
      customerPhone: _s(customer['phone']),
      username: _s(customer['username']),
      area: _s(customer['area']),
      items: [
        for (final i in list(json['items']))
          (description: _s(i['description']) ?? '-', quantity: _n(i['quantity']), price: _n(i['price']), total: _n(i['total'])),
      ],
      fees: [for (final f in list(json['additionalFees'])) (name: _s(f['name']) ?? '-', amount: _n(f['amount']))],
      taxBase: tax['hasTax'] == true ? _n(tax['baseAmount']) : null,
      taxRate: tax['hasTax'] == true ? _n(tax['taxRate']) : null,
      taxAmount: tax['hasTax'] == true ? _n(tax['taxAmount']) : null,
      amountFormatted: _s(json['amountFormatted']) ?? '-',
      paymentLink: _s(json['paymentLink']),
      paidVia: _s(json['paidVia']),
    );
  }
}

String _idr(num v) {
  final digits = v.round().abs().toString();
  final buf = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) buf.write('.');
    buf.write(digits[i]);
  }
  return '${v < 0 ? '-' : ''}Rp $buf';
}

String _num(num v) => v % 1 == 0 ? v.toInt().toString() : v.toString();

String _esc(String? s) => (s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

String _viaLabel(String? via, {required bool short}) => switch (via) {
  'gateway' => short ? 'Gateway' : 'Payment Gateway',
  'transfer' => short ? 'Transfer' : 'Transfer Manual',
  _ => short ? 'Admin' : 'Dikonfirmasi Admin',
};

/// Invoice ukuran normal (A4). Isi dan gayanya sama dengan "Standar Printer" di web admin.
String invoiceA4Html(InvoicePrintData d) {
  final statusText = d.isPaid
      ? '&#10003; LUNAS'
      : d.status.toUpperCase() == 'OVERDUE'
          ? '&#9888; TERLAMBAT'
          : '&#9203; BELUM BAYAR';
  final rows = StringBuffer();
  for (final i in d.items) {
    rows.write('<tr><td>${_esc(i.description)}</td><td style="text-align:center">${_num(i.quantity)}</td><td class="td-right">${_idr(i.price)}</td><td class="td-right">${_idr(i.total)}</td></tr>');
  }
  for (final f in d.fees) {
    rows.write('<tr><td>${_esc(f.name)}</td><td style="text-align:center">1</td><td class="td-right">${_idr(f.amount)}</td><td class="td-right">${_idr(f.amount)}</td></tr>');
  }
  if (d.hasTax) {
    rows.write('<tr style="background:#f9fafb"><td colspan="3" style="text-align:right;font-size:11px;color:#555;padding:5px 10px">Subtotal</td><td class="td-right" style="color:#555;font-size:11px;padding:5px 10px">${_idr(d.taxBase!)}</td></tr>');
    rows.write('<tr style="background:#fffbeb"><td colspan="3" style="text-align:right;font-size:11px;color:#d97706;padding:5px 10px">PPN ${_num(d.taxRate!)}%</td><td class="td-right" style="color:#d97706;font-size:11px;padding:5px 10px">${_idr(d.taxAmount!)}</td></tr>');
  }
  final payBlock = d.paidAt == null && d.paymentLink != null
      ? '''<div class="actions-grid">
          <div class="payment-card">
            <div class="payment-card-title">Link Pembayaran Online</div>
            <p class="payment-note">Pelanggan dapat membuka link berikut untuk melakukan pembayaran langsung. Link ini bisa dibuka dari ponsel atau browser.</p>
            <a class="payment-link" href="${_esc(d.paymentLink)}">${_esc(d.paymentLink)}</a>
          </div>
          <div class="payment-card">
            <div class="payment-card-title">Petunjuk Pembayaran</div>
            <p class="payment-note">Jika pelanggan belum membayar, arahkan pelanggan untuk menggunakan link pembayaran online di samping atau transfer manual ke rekening perusahaan di bawah.</p>
          </div>
        </div>'''
      : '';
  final String bottom;
  if (d.paidAt != null) {
    bottom = '<div class="paid-stamp"><div class="paid-stamp-text">LUNAS</div><div class="paid-stamp-sub">Dibayar pada ${_esc(d.paidAt)}</div></div>';
  } else if (d.bankAccounts.isNotEmpty) {
    final cards = d.bankAccounts
        .map((b) => '<div style="border:1px solid #0d948840;border-radius:8px;padding:10px 14px;background:#fff"><div style="font-weight:bold;font-size:12px;color:#0d9488;margin-bottom:4px">${_esc(b.bank)}</div><div style="font-size:14px;font-weight:bold;letter-spacing:1px">${_esc(b.number)}</div><div style="font-size:11px;color:#555;margin-top:2px">a/n ${_esc(b.name)}</div></div>')
        .join();
    bottom = '''<div style="margin:18px 0;padding:16px;border:1px solid #6ee7b7;border-radius:8px;background:#f0fdfa">
          <div class="section-title" style="margin-bottom:10px">Pembayaran Manual</div>
          <p style="margin:0 0 12px;font-size:11px;color:#555">Transfer ke salah satu rekening berikut sebelum jatuh tempo:</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px">$cards</div>
        </div>''';
  } else {
    bottom = '';
  }
  return '''<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Invoice ${_esc(d.number)}</title>
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, sans-serif; font-size: 11px; color: #1f2937; margin: 0; padding: 0; background: #fff; }
  .content { padding: 6mm 8mm; }
  .topbar { height: 7px; background: #0d9488; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 18px; gap: 20px; }
  .brand-wrap { display: flex; align-items: center; gap: 14px; }
  .header-right { text-align: right; }
  .logo-box { width: 78px; height: 78px; border-radius: 16px; background: #f0fdfa; border: 1px solid #c7f9f1; display: flex; align-items: center; justify-content: center; padding: 10px; }
  .company-name { font-size: 20px; font-weight: bold; color: #0d9488; }
  .company-sub { color: #555; margin-top: 3px; font-size: 10px; line-height: 1.6; }
  .inv-title { font-size: 26px; font-weight: bold; color: #111; letter-spacing: 2px; line-height: 1.3; }
  .inv-number { font-size: 13px; font-weight: bold; color: #0d9488; margin: 4px 0; line-height: 1.4; }
  .status-badge { display: inline-block; padding: 3px 12px; border-radius: 20px; font-size: 11px; font-weight: bold; }
  .paid-badge { background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; }
  .pending-badge { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }
  .divider { border: none; border-top: 2px solid #0d9488; margin: 14px 0; }
  .section-title { font-weight: bold; font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 6px; }
  .bill-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 18px; }
  .meta-card { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 14px; padding: 14px 16px; break-inside: avoid; }
  .info-row { margin-bottom: 3px; }
  .info-label { color: #555; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; table-layout: fixed; }
  th { background: #0d9488; color: #fff; padding: 8px 10px; text-align: left; font-size: 11px; }
  td { padding: 7px 10px; border-bottom: 1px solid #f0f0f0; font-size: 11px; word-break: break-word; }
  .td-right { text-align: right; }
  .total-row td { font-weight: bold; font-size: 13px; background: #f0fdfa; border-top: 2px solid #0d9488; }
  .actions-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 14px; margin: 18px 0 6px; }
  .payment-card { padding: 16px; border-radius: 14px; border: 1px solid #99f6e4; background: #f0fdfa; break-inside: avoid; }
  .payment-card-title { font-size: 13px; font-weight: 700; color: #0f766e; margin-bottom: 6px; }
  .payment-link { display: block; margin-top: 10px; padding: 10px 12px; border-radius: 10px; background: #0f172a; color: #fff; text-decoration: none; font-size: 11px; line-height: 1.5; word-break: break-all; }
  .payment-note { margin: 0; color: #475569; font-size: 11px; line-height: 1.6; }
  .paid-stamp { display: block; margin: 20px auto; padding: 12px 28px; border: 4px solid #10b981; border-radius: 10px; text-align: center; width: fit-content; break-inside: avoid; }
  .paid-stamp-text { font-size: 24px; font-weight: bold; color: #10b981; letter-spacing: 6px; }
  .paid-stamp-sub { font-size: 11px; color: #555; margin-top: 2px; }
  .footer { margin-top: 28px; text-align: center; color: #aaa; font-size: 10px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
</style></head><body>
<div class="topbar"></div>
<div class="content">
<div class="header">
  <div class="brand-wrap">
    ${d.logo != null ? '<div class="logo-box"><img src="${_esc(d.logo)}" style="max-height:58px;max-width:58px;width:auto;object-fit:contain" alt="" onerror="this.remove()"></div>' : ''}
    <div>
      <div class="company-name">${_esc(d.companyName)}</div>
      <div class="company-sub">
        ${d.companyAddress != null ? '${_esc(d.companyAddress)}<br>' : ''}
        ${d.companyPhone != null ? 'Telp: ${_esc(d.companyPhone)}<br>' : ''}
        ${_esc(d.companyEmail)}
      </div>
    </div>
  </div>
  <div class="header-right">
    <div class="inv-title">INVOICE</div>
    <div class="inv-number">${_esc(d.number)}</div>
    <div>${d.isPaid ? '<span class="status-badge paid-badge">&#10003; SUDAH BAYAR</span>' : '<span class="status-badge pending-badge">BELUM BAYAR</span>'}</div>
  </div>
</div>
<hr class="divider">
<div class="bill-grid">
  <div class="meta-card">
    <div class="section-title">Dari</div>
    <div class="info-row"><strong>${_esc(d.companyName)}</strong></div>
    ${d.companyAddress != null ? '<div class="info-row">${_esc(d.companyAddress)}</div>' : ''}
    ${d.companyPhone != null ? '<div class="info-row">Telp: ${_esc(d.companyPhone)}</div>' : ''}
  </div>
  <div class="meta-card">
    <div class="section-title">Kepada</div>
    <div class="info-row"><strong>${_esc(d.customerName)}</strong></div>
    ${d.customerId != null ? '<div class="info-row"><span class="info-label">ID Pelanggan: </span>${_esc(d.customerId)}</div>' : ''}
    ${d.customerPhone != null ? '<div class="info-row"><span class="info-label">Telp: </span>${_esc(d.customerPhone)}</div>' : ''}
    ${d.username != null ? '<div class="info-row"><span class="info-label">Username: </span>${_esc(d.username)}</div>' : ''}
    ${d.area != null ? '<div class="info-row"><span class="info-label">Area: </span>${_esc(d.area)}</div>' : ''}
  </div>
</div>
<div class="bill-grid">
  <div class="meta-card">
    <div class="section-title">Detail Invoice</div>
    <div class="info-row"><span class="info-label">No Invoice: </span><strong>${_esc(d.number)}</strong></div>
    <div class="info-row"><span class="info-label">Tanggal: </span>${_esc(d.date)}</div>
    <div class="info-row"><span class="info-label">Jatuh Tempo: </span>${_esc(d.dueDate)}</div>
    ${d.paidAt != null ? '<div class="info-row"><span class="info-label">Tgl Bayar: </span>${_esc(d.paidAt)}</div>' : ''}
  </div>
  <div class="meta-card">
    <div class="section-title">Status Pembayaran</div>
    <div class="info-row"><span class="info-label">Status: </span><strong>$statusText</strong></div>
    ${d.paidAt != null ? '<div class="info-row"><span class="info-label">Dibayar pada: </span>${_esc(d.paidAt)}</div><div class="info-row"><span class="info-label">Via: </span>${_viaLabel(d.paidVia, short: false)}</div>' : ''}
  </div>
</div>
<div class="section-title">Rincian Layanan</div>
<table>
  <thead><tr><th>Deskripsi</th><th style="width:60px;text-align:center">Qty</th><th style="width:130px;text-align:right">Harga</th><th style="width:130px;text-align:right">Total</th></tr></thead>
  <tbody>
    $rows
    <tr class="total-row"><td colspan="3" class="td-right">TOTAL</td><td class="td-right">${_esc(d.amountFormatted)}</td></tr>
  </tbody>
</table>
$payBlock
$bottom
<div class="footer">Terima kasih atas kepercayaan Anda &mdash; ${_esc(d.companyName)}${d.poweredBy != null ? '<br><span style="font-size:9px">Support by ${_esc(d.poweredBy)}</span>' : ''}</div>
</div>
</body></html>''';
}

/// Struk thermal 80 mm lewat dialog cetak sistem. Sama dengan "Thermal Printer" di web admin.
String invoiceThermalHtml(InvoicePrintData d, {String cashier = 'Administrator'}) {
  final lines = StringBuffer();
  for (final i in d.items) {
    lines.write('<div style="margin-bottom:3px">${_esc(i.description)}</div><div class="row"><span>&nbsp;&nbsp;${_num(i.quantity)} x</span><span>${_idr(i.price)}</span></div>');
  }
  for (final f in d.fees) {
    lines.write('<div style="margin-bottom:3px">${_esc(f.name)}</div><div class="row"><span>&nbsp;&nbsp;1 x</span><span>${_idr(f.amount)}</span></div>');
  }
  final tail = d.paidAt != null
      ? '''<div class="dashed"></div>
        <div class="row"><span>Tgl Bayar</span><span>${_esc(d.paidAt)}</span></div>
        <div class="row"><span>Metode</span><span>${_viaLabel(d.paidVia, short: true)}</span></div>
        <div class="lunas-stamp">** LUNAS **</div>'''
      : '${d.paymentLink != null ? '<div class="pay-box"><div class="center bold">Link Pembayaran</div><div class="pay-link">${_esc(d.paymentLink)}</div></div>' : ''}${d.bankAccounts.isNotEmpty ? '<div style="margin:6px 0"><div class="center bold">Transfer Manual</div>${d.bankAccounts.map((b) => '<div class="bank-box"><div class="bold">${_esc(b.bank)}</div><div>${_esc(b.number)}</div><div class="sm">a/n ${_esc(b.name)}</div></div>').join()}</div>' : '<div class="center sm" style="margin:6px 0">Harap bayar sebelum jatuh tempo</div>'}';
  return '''<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Struk ${_esc(d.number)}</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; }
  body { font-family: 'Courier New', Courier, monospace; font-size: 11px; margin: 0; padding: 0; color: #000; background: #fff; }
  .receipt { border-top: 4px solid #0d9488; padding: 5mm 4mm; }
  .logo { display: block; max-width: 34mm; max-height: 14mm; margin: 0 auto 3px; object-fit: contain; }
  .center { text-align: center; }
  .bold { font-weight: bold; }
  .big { font-size: 14px; }
  .dashed { border-top: 1px dashed #000; margin: 5px 0; }
  .row { display: flex; justify-content: space-between; margin-bottom: 2px; }
  .row span:first-child { color: #444; flex-shrink: 0; margin-right: 8px; }
  .row span:last-child { text-align: right; }
  .total-row { font-weight: bold; font-size: 13px; }
  .lunas-stamp { display: block; text-align: center; font-size: 17px; font-weight: bold; border: 3px double #000; padding: 4px 14px; margin: 8px auto; width: fit-content; letter-spacing: 3px; }
  .sm { font-size: 10px; color: #555; }
  .bank-box { border: 1px dashed #000; padding: 5px; margin: 4px 0; }
  .pay-box { border: 1px solid #0d9488; background: #f0fdfa; padding: 6px; margin: 6px 0; }
  .pay-link { display: block; color: #0f172a; word-break: break-all; margin-top: 4px; }
</style></head><body>
<div class="receipt">
${d.logo != null ? '<img class="logo" src="${_esc(d.logo)}" alt="" onerror="this.remove()">' : ''}
<div class="center bold big">${_esc(d.companyName)}</div>
${d.companyAddress != null ? '<div class="center sm">${_esc(d.companyAddress)}</div>' : ''}
${d.companyPhone != null ? '<div class="center sm">Telp: ${_esc(d.companyPhone)}</div>' : ''}
<div class="dashed"></div>
<div class="row"><span>No</span><span>${_esc(d.number)}</span></div>
<div class="row"><span>Tgl</span><span>${_esc(d.date)}</span></div>
<div class="row"><span>Kasir</span><span>${_esc(cashier)}</span></div>
<div class="dashed"></div>
<div class="row"><span>Pelanggan</span><span>${_esc(d.customerName)}</span></div>
${d.customerId != null ? '<div class="row"><span>ID</span><span>${_esc(d.customerId)}</span></div>' : ''}
${d.customerPhone != null ? '<div class="row"><span>Telp</span><span>${_esc(d.customerPhone)}</span></div>' : ''}
${d.area != null ? '<div class="row"><span>Area</span><span>${_esc(d.area)}</span></div>' : ''}
<div class="dashed"></div>
$lines
<div class="dashed"></div>
${d.hasTax ? '<div class="row"><span>Subtotal</span><span>${_idr(d.taxBase!)}</span></div><div class="row"><span>PPN ${_num(d.taxRate!)}%</span><span>${_idr(d.taxAmount!)}</span></div><div class="dashed"></div>' : ''}
<div class="row total-row"><span>TOTAL</span><span>${_esc(d.amountFormatted)}</span></div>
<div class="dashed"></div>
<div class="row"><span>Jatuh Tempo</span><span>${_esc(d.dueDate)}</span></div>
$tail
<div class="dashed"></div>
<div class="center sm" style="margin-top:4px">Terima kasih</div>
${d.poweredBy != null ? '<div class="center sm" style="margin-top:2px">Support by ${_esc(d.poweredBy)}</div>' : ''}
</div>
</body></html>''';
}

/// Perintah ESC/POS "bukti pembayaran" untuk printer thermal Bluetooth.
/// Susunan barisnya sama dengan `BluetoothPrinter.printReceipt` di web.
List<int> invoiceReceiptBytes(Generator gen, InvoicePrintData d, {required int columns, String? collector}) {
  String left(String s, int w) => s.length >= w ? s : s.padRight(w);
  String right(String s, int w) => s.length >= w ? s : s.padLeft(w);
  final out = <int>[...gen.reset()];
  void line(String text, {PosStyles styles = const PosStyles()}) => out.addAll(gen.text(text, styles: styles));
  void rule() => line('-' * columns);

  line(d.companyName, styles: const PosStyles(align: PosAlign.center, bold: true, height: PosTextSize.size2, width: PosTextSize.size2));
  if (d.companyAddress != null) line(d.companyAddress!, styles: const PosStyles(align: PosAlign.center));
  if (d.companyPhone != null) line('Telp: ${d.companyPhone}', styles: const PosStyles(align: PosAlign.center));
  rule();
  line('BUKTI PEMBAYARAN', styles: const PosStyles(align: PosAlign.center, bold: true));
  rule();
  line('No    : ${d.number}');
  line('Tgl   : ${d.date}');
  if (d.paidAt != null) line('Bayar : ${d.paidAt}');
  if (collector != null && collector.isNotEmpty) line('Kolek : $collector');
  rule();
  line('Pelanggan: ${d.customerName}');
  if (d.customerId != null) line('ID       : ${d.customerId}');
  if (d.username != null) line('User     : ${d.username}');
  if (d.area != null) line('Area     : ${d.area}');
  rule();
  final qtyW = columns - 20;
  for (final i in d.items) {
    line(i.description);
    line('${left('  ${_num(i.quantity)}x', qtyW)}${right(_idr(i.price), 10)}${right(_idr(i.total), 10)}');
  }
  for (final f in d.fees) {
    line(f.name);
    line('  1x${right(_idr(f.amount), columns - 4)}');
  }
  rule();
  line('TOTAL: ${d.amountFormatted}', styles: const PosStyles(align: PosAlign.center, bold: true, height: PosTextSize.size2));
  if (d.isPaid) {
    out.addAll(gen.feed(1));
    line('** LUNAS **', styles: const PosStyles(align: PosAlign.center, bold: true));
  }
  rule();
  line('Terima kasih', styles: const PosStyles(align: PosAlign.center));
  line('Powered by Salfanet Radius', styles: const PosStyles(align: PosAlign.center));
  out.addAll(gen.feed(4));
  out.addAll(gen.cut());
  return out;
}

/// Nomor WhatsApp untuk tautan wa.me: hanya angka, awalan 0 diganti 62.
String waNumber(String phone) {
  var n = phone.replaceAll(RegExp(r'[^0-9]'), '');
  if (n.startsWith('0')) n = '62${n.substring(1)}';
  if (n.startsWith('8')) n = '62$n';
  return n;
}

/// Pesan WhatsApp berisi seluruh isi invoice. Dikirim manual dari WhatsApp pengguna
/// (tanpa gateway), jadi teksnya disusun di perangkat dari data invoice yang sama dengan cetak.
String invoiceWhatsAppText(InvoicePrintData d) {
  final b = StringBuffer();
  b.writeln(d.isPaid ? '*BUKTI PEMBAYARAN LUNAS*' : '*TAGIHAN INTERNET*');
  b.writeln(d.companyName);
  b.writeln();
  b.writeln('Yth. *${d.customerName}*');
  if (d.customerId != null) b.writeln('ID Pelanggan: ${d.customerId}');
  if (d.username != null) b.writeln('Username: ${d.username}');
  if (d.area != null) b.writeln('Area: ${d.area}');
  b.writeln();
  b.writeln('*No Invoice:* ${d.number}');
  b.writeln('*Tanggal:* ${d.date}');
  b.writeln('*Jatuh Tempo:* ${d.dueDate}');
  b.writeln('*Status:* ${d.isPaid ? 'LUNAS' : d.status.toUpperCase() == 'OVERDUE' ? 'TERLAMBAT' : 'BELUM BAYAR'}');
  if (d.paidAt != null) {
    b.writeln('*Tanggal Bayar:* ${d.paidAt}');
    b.writeln('*Via:* ${_viaLabel(d.paidVia, short: false)}');
  }
  b.writeln();
  b.writeln('*Rincian*');
  for (final i in d.items) {
    b.writeln('- ${i.description}: ${_num(i.quantity)} x ${_idr(i.price)} = ${_idr(i.total)}');
  }
  for (final f in d.fees) {
    b.writeln('- ${f.name}: ${_idr(f.amount)}');
  }
  if (d.hasTax) {
    b.writeln('Subtotal: ${_idr(d.taxBase!)}');
    b.writeln('PPN ${_num(d.taxRate!)}%: ${_idr(d.taxAmount!)}');
  }
  b.writeln('*TOTAL: ${d.amountFormatted}*');
  if (!d.isPaid) {
    if (d.paymentLink != null) {
      b.writeln();
      b.writeln('Bayar online lewat link berikut:');
      b.writeln(d.paymentLink);
    }
    if (d.bankAccounts.isNotEmpty) {
      b.writeln();
      b.writeln('Atau transfer manual ke:');
      for (final a in d.bankAccounts) {
        b.writeln('- ${a.bank} ${a.number} a/n ${a.name}');
      }
    }
    b.writeln();
    b.writeln('Mohon lakukan pembayaran sebelum jatuh tempo.');
  } else {
    if (d.paymentLink != null) {
      b.writeln();
      b.writeln('Invoice elektronik:');
      b.writeln(d.paymentLink);
    }
    b.writeln();
    b.writeln('Terima kasih atas pembayaran Anda.');
  }
  b.writeln(d.companyName);
  if (d.companyPhone != null) b.write('Telp: ${d.companyPhone}');
  return b.toString().trimRight();
}
