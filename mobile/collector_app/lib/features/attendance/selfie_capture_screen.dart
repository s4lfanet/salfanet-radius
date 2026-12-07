import 'package:camera/camera.dart';
import 'package:flutter/material.dart';

/// Kamera depan di dalam aplikasi untuk selfie absensi.
/// Mengembalikan foto hasil jepretan, atau null bila dibatalkan atau kamera tidak bisa dibuka.
class SelfieCaptureScreen extends StatefulWidget {
  const SelfieCaptureScreen({super.key, required this.title});

  final String title;

  @override
  State<SelfieCaptureScreen> createState() => _SelfieCaptureScreenState();
}

class _SelfieCaptureScreenState extends State<SelfieCaptureScreen> {
  CameraController? _controller;
  String? _error;
  bool _taking = false;

  @override
  void initState() {
    super.initState();
    _open();
  }

  Future<void> _open() async {
    try {
      final cameras = await availableCameras();
      final fronts = cameras.where((c) => c.lensDirection == CameraLensDirection.front).toList();
      if (fronts.isEmpty) {
        if (mounted) setState(() => _error = 'Kamera depan tidak tersedia di HP ini.');
        return;
      }
      final controller = CameraController(
        fronts.first,
        ResolutionPreset.high,
        enableAudio: false,
        imageFormatGroup: ImageFormatGroup.jpeg,
      );
      await controller.initialize();
      if (!mounted) {
        await controller.dispose();
        return;
      }
      setState(() => _controller = controller);
    } on CameraException catch (e) {
      if (!mounted) return;
      final denied = e.code.startsWith('CameraAccess');
      setState(() => _error = denied
          ? 'Izin kamera diperlukan. Izinkan kamera di Pengaturan HP lalu coba lagi.'
          : 'Kamera tidak dapat dibuka. Coba lagi.');
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  Future<void> _snap() async {
    final controller = _controller;
    if (controller == null || _taking || !controller.value.isInitialized) return;
    setState(() => _taking = true);
    try {
      final shot = await controller.takePicture();
      if (!mounted) return;
      Navigator.of(context).pop<XFile>(shot);
    } on CameraException {
      if (!mounted) return;
      setState(() {
        _taking = false;
        _error = 'Foto gagal diambil. Coba lagi.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = _controller;
    final ready = controller != null && controller.value.isInitialized;
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: Text(widget.title),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Center(
                child: _error != null
                    ? Padding(
                        padding: const EdgeInsets.all(24),
                        child: Text(
                          _error!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.white, fontSize: 16),
                        ),
                      )
                    : ready
                        ? AspectRatio(
                            aspectRatio: 1 / controller.value.aspectRatio,
                            child: CameraPreview(controller),
                          )
                        : const CircularProgressIndicator(),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 24),
              child: _error != null
                  ? OutlinedButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: const Text('Tutup'),
                    )
                  : SizedBox(
                      width: double.infinity,
                      height: 56,
                      child: FilledButton.icon(
                        onPressed: ready && !_taking ? _snap : null,
                        icon: const Icon(Icons.camera_alt_outlined),
                        label: Text(_taking ? 'Memproses...' : 'Ambil foto'),
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
