import 'package:esc_pos_utils_plus/esc_pos_utils_plus.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

// Data contoh hanya untuk tes; bentuknya mengikuti respons /api/invoices/{id}/pdf.
Map<String, dynamic> _json({bool paid = false}) => {
  'company': {
    'name': 'Net <Contoh>',
    'address': 'Jl. Contoh 1',
    'phone': '0800',
    'bankAccounts': [
      {'bankName': 'Bank A', 'accountNumber': '123', 'accountName': 'PT Contoh'},
    ],
  },
  'invoice': {'number': 'INV-1', 'date': '1 Des 2026', 'dueDate': '10 Des 2026', 'status': paid ? 'PAID' : 'PENDING', 'paidAt': paid ? '5 Des 2026' : null},
  'customer': {'name': 'Budi', 'customerId': 'C01', 'username': 'budi', 'area': 'Utara'},
  'items': [
    {'description': 'Paket Internet - 10 Mbps', 'quantity': 1, 'price': 150000, 'total': 150000},
  ],
  'additionalFees': [
    {'name': 'Biaya admin', 'amount': 2500},
  ],
  'tax': {'hasTax': true, 'baseAmount': 150000, 'taxRate': 11.0, 'taxAmount': 16500},
  'amountFormatted': 'Rp 166.500',
  'paymentLink': paid ? null : 'https://pay.test/abc',
  'paidVia': paid ? 'transfer' : null,
};

void main() {
  test('data cetak dibaca dari respons pdf', () {
    final d = InvoicePrintData.fromJson(_json());
    expect(d.number, 'INV-1');
    expect(d.isPaid, isFalse);
    expect(d.items.single.price, 150000);
    expect(d.fees.single.amount, 2500);
    expect(d.hasTax, isTrue);
    expect(d.bankAccounts.single.bank, 'Bank A');
  });

  test('invoice A4 belum lunas memuat link bayar dan rekening, nama di-escape', () {
    final html = invoiceA4Html(InvoicePrintData.fromJson(_json()));
    expect(html, contains('BELUM BAYAR'));
    expect(html, contains('https://pay.test/abc'));
    expect(html, contains('Pembayaran Manual'));
    expect(html, contains('Rp 150.000'));
    expect(html, contains('PPN 11%'));
    expect(html, contains('Net &lt;Contoh&gt;'));
    expect(html, isNot(contains('Net <Contoh>')));
  });

  test('invoice A4 lunas memuat stempel lunas dan cara bayar', () {
    final html = invoiceA4Html(InvoicePrintData.fromJson(_json(paid: true)));
    expect(html, contains('SUDAH BAYAR'));
    expect(html, contains('Dibayar pada 5 Des 2026'));
    expect(html, contains('Transfer Manual'));
    expect(html, isNot(contains('Link Pembayaran Online')));
  });

  test('struk thermal lunas dan belum lunas', () {
    final paid = invoiceThermalHtml(InvoicePrintData.fromJson(_json(paid: true)), cashier: 'Kolektor');
    expect(paid, contains('** LUNAS **'));
    expect(paid, contains('Kolektor'));
    final unpaid = invoiceThermalHtml(InvoicePrintData.fromJson(_json()));
    expect(unpaid, contains('Link Pembayaran'));
    expect(unpaid, contains('Transfer Manual'));
  });

  test('perintah ESC/POS Bluetooth tersusun untuk kertas 58 dan 80 mm', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final profile = await CapabilityProfile.load();
    for (final cols in [32, 48]) {
      final gen = Generator(cols == 32 ? PaperSize.mm58 : PaperSize.mm80, profile);
      final bytes = invoiceReceiptBytes(gen, InvoicePrintData.fromJson(_json(paid: true)), columns: cols);
      expect(bytes.length, greaterThan(100));
    }
  });

  test('pesan WhatsApp memuat seluruh isi invoice', () {
    final unpaid = invoiceWhatsAppText(InvoicePrintData.fromJson(_json()));
    expect(unpaid, contains('INV-1'));
    expect(unpaid, contains('BELUM BAYAR'));
    expect(unpaid, contains('Paket Internet - 10 Mbps'));
    expect(unpaid, contains('Biaya admin'));
    expect(unpaid, contains('PPN 11%'));
    expect(unpaid, contains('Rp 166.500'));
    expect(unpaid, contains('https://pay.test/abc'));
    expect(unpaid, contains('Bank A 123 a/n PT Contoh'));

    final paid = invoiceWhatsAppText(InvoicePrintData.fromJson(_json(paid: true)));
    expect(paid, contains('BUKTI PEMBAYARAN LUNAS'));
    expect(paid, contains('Transfer Manual'));
    expect(paid, isNot(contains('pay.test')));
  });

  test('nomor WhatsApp dinormalkan ke awalan 62', () {
    expect(waNumber('0812-3456-789'), '628123456789');
    expect(waNumber('+62 812 3456'), '628123456');
    expect(waNumber('812345'), '62812345');
    expect(waNumber(''), '');
  });

  test('logo data URI tetap utuh di HTML cetak', () {
    final j = _json();
    (j['company'] as Map)['logo'] = 'data:image/png;base64,AAAA';
    expect(invoiceA4Html(InvoicePrintData.fromJson(j)), contains('src="data:image/png;base64,AAAA"'));
  });
}
