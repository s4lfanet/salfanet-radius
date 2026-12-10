import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salfanet_shared_ui/salfanet_shared_ui.dart';

Widget _host(Future<PaymentOutcome> Function() check, void Function(PaymentOutcomeStatus) onDone, {int maxChecks = 3}) => MaterialApp(
      home: Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () async => onDone(await showPaymentOutcome(
              context,
              check: check,
              paidMessage: 'Saldo bertambah',
              interval: const Duration(milliseconds: 10),
              maxChecks: maxChecks,
            )),
            child: const Text('buka'),
          ),
        ),
      ),
    );

void main() {
  testWidgets('berhasil: menampilkan pesan lunas dan detail', (tester) async {
    PaymentOutcomeStatus? done;
    await tester.pumpWidget(_host(() async => const PaymentOutcome(PaymentOutcomeStatus.paid, detail: 'Saldo Rp100.000'), (s) => done = s));
    await tester.tap(find.text('buka'));
    await tester.pumpAndSettle();
    expect(find.text('Saldo bertambah'), findsOneWidget);
    expect(find.text('Saldo Rp100.000'), findsOneWidget);
    await tester.tap(find.text('Selesai'));
    await tester.pumpAndSettle();
    expect(done, PaymentOutcomeStatus.paid);
  });

  testWidgets('gagal: menampilkan pesan gagal', (tester) async {
    await tester.pumpWidget(_host(() async => const PaymentOutcome(PaymentOutcomeStatus.failed), (_) {}));
    await tester.tap(find.text('buka'));
    await tester.pumpAndSettle();
    expect(find.textContaining('gagal atau dibatalkan'), findsOneWidget);
  });

  testWidgets('masih menunggu setelah batas pengecekan', (tester) async {
    var calls = 0;
    await tester.pumpWidget(_host(() async {
      calls++;
      throw Exception('jaringan');
    }, (_) {}));
    await tester.tap(find.text('buka'));
    await tester.pumpAndSettle();
    expect(calls, 3);
    expect(find.textContaining('belum kami terima'), findsOneWidget);
  });
}
