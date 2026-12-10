import 'package:flutter/material.dart';

import 'design_tokens.dart';

enum PaymentOutcomeStatus { paid, pending, failed }

class PaymentOutcome {
  const PaymentOutcome(this.status, {this.detail});
  final PaymentOutcomeStatus status;

  /// Extra line under the message, e.g. the new balance.
  final String? detail;
}

/// Shows the result of a payment inside the app after the gateway page closes.
///
/// [check] is asked every [interval] (up to [maxChecks] times) until the
/// payment is paid or failed; the gateway's webhook can arrive a few seconds
/// after the customer is sent back. When it is still pending at the end the
/// dialog says so instead of guessing.
Future<PaymentOutcomeStatus> showPaymentOutcome(
  BuildContext context, {
  required Future<PaymentOutcome> Function() check,
  required String paidMessage,
  String title = 'Pembayaran',
  Duration interval = const Duration(seconds: 3),
  int maxChecks = 15,
}) async {
  final result = await showDialog<PaymentOutcomeStatus>(
    context: context,
    barrierDismissible: false,
    builder: (_) => _PaymentOutcomeDialog(check: check, paidMessage: paidMessage, title: title, interval: interval, maxChecks: maxChecks),
  );
  return result ?? PaymentOutcomeStatus.pending;
}

class _PaymentOutcomeDialog extends StatefulWidget {
  const _PaymentOutcomeDialog({
    required this.check,
    required this.paidMessage,
    required this.title,
    required this.interval,
    required this.maxChecks,
  });
  final Future<PaymentOutcome> Function() check;
  final String paidMessage;
  final String title;
  final Duration interval;
  final int maxChecks;

  @override
  State<_PaymentOutcomeDialog> createState() => _PaymentOutcomeDialogState();
}

class _PaymentOutcomeDialogState extends State<_PaymentOutcomeDialog> {
  PaymentOutcome? _result;

  @override
  void initState() {
    super.initState();
    _poll();
  }

  Future<void> _poll() async {
    for (var i = 0; i < widget.maxChecks; i++) {
      PaymentOutcome? outcome;
      try {
        outcome = await widget.check();
      } catch (_) {
        // A failed check is retried; the payment may still be going through.
      }
      if (!mounted) return;
      if (outcome != null && outcome.status != PaymentOutcomeStatus.pending) {
        setState(() => _result = outcome);
        return;
      }
      await Future<void>.delayed(widget.interval);
      if (!mounted) return;
    }
    setState(() => _result = const PaymentOutcome(PaymentOutcomeStatus.pending));
  }

  @override
  Widget build(BuildContext context) {
    final result = _result;
    final colors = context.semanticColors;
    final text = Theme.of(context).textTheme;

    final (IconData icon, SemanticPair pair, String message) = switch (result?.status) {
      PaymentOutcomeStatus.paid => (Icons.check_circle_rounded, colors.success, widget.paidMessage),
      PaymentOutcomeStatus.failed => (Icons.cancel_rounded, colors.danger, 'Pembayaran gagal atau dibatalkan. Anda bisa mencoba lagi.'),
      PaymentOutcomeStatus.pending => (Icons.schedule_rounded, colors.warning, 'Pembayaran belum kami terima. Bila Anda sudah membayar, status diperbarui otomatis setelah pembayaran diterima.'),
      null => (Icons.hourglass_top_rounded, colors.info, 'Memeriksa pembayaran…'),
    };

    return AlertDialog(
      title: Text(widget.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (result == null)
            const SizedBox(width: 44, height: 44, child: CircularProgressIndicator())
          else
            Icon(icon, size: 52, color: pair.fg),
          const SizedBox(height: 14),
          Text(message, textAlign: TextAlign.center, style: text.bodyLarge),
          if (result?.detail != null) ...[
            const SizedBox(height: 6),
            Text(result!.detail!, textAlign: TextAlign.center, style: text.bodyMedium),
          ],
        ],
      ),
      actions: [
        if (result != null)
          FilledButton(onPressed: () => Navigator.of(context).pop(result.status), child: const Text('Selesai')),
      ],
    );
  }
}
