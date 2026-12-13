import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../../core/theme/feature_colors.dart';
import '../../core/widgets/state_views.dart';

class SpeedtestScreen extends StatefulWidget {
  const SpeedtestScreen({super.key});

  @override
  State<SpeedtestScreen> createState() => _SpeedtestScreenState();
}

class _SpeedtestScreenState extends State<SpeedtestScreen> {
  late final WebViewController _controller;
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(NavigationDelegate(
        onPageFinished: (_) {
          if (mounted) setState(() => _loading = false);
        },
        onWebResourceError: (e) {
          if (mounted && (e.isForMainFrame ?? true)) {
            setState(() {
              _loading = false;
              _failed = true;
            });
          }
        },
      ))
      ..loadRequest(Uri.parse('https://openspeedtest.com/speedtest'));
  }

  void _reload() {
    setState(() {
      _loading = true;
      _failed = false;
    });
    _controller.reload();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: featureAppBar(
        title: 'Speed Test',
        icon: Icons.network_check_rounded,
        accent: FeatureColors.speedtest,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Muat ulang',
            onPressed: _reload,
          ),
        ],
      ),
      body: Stack(
        children: [
          WebViewWidget(controller: _controller),
          if (_failed)
            Container(
              color: Theme.of(context).colorScheme.surface,
              child: ScrollableCenter(
                child: AppErrorState(message: 'Alat speed test gagal dimuat. Periksa sambungan internet Anda, lalu coba lagi.', onRetry: _reload),
              ),
            ),
          if (_loading)
            Container(
              color: Theme.of(context).colorScheme.surface,
              child: const Center(child: AppLoadingState(label: 'Menyiapkan alat ukur...')),
            ),
        ],
      ),
    );
  }
}
