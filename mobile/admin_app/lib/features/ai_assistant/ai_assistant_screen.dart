import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

import '../../core/api/api_client.dart';

class _Msg {
  _Msg(this.fromUser, this.text, {this.isError = false});
  final bool fromUser;
  final String text;
  final bool isError;
}

/// Super Admin only. Chat history lives in this screen's memory and is sent
/// with each request; the server stores nothing.
class AiAssistantScreen extends StatefulWidget {
  const AiAssistantScreen({super.key});

  @override
  State<AiAssistantScreen> createState() => _AiAssistantScreenState();
}

class _AiAssistantScreenState extends State<AiAssistantScreen> {
  final _api = ApiClient.instance;
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final _messages = <_Msg>[];
  AudioRecorder? _recorder;
  AudioPlayer? _player;
  bool _busy = false;
  bool _recording = false;
  bool _loadingSettings = true;
  bool _ready = false;
  bool _voice = false;

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    _recorder?.dispose();
    _player?.dispose();
    super.dispose();
  }

  Future<void> _loadSettings() async {
    try {
      final res = await _api.get('/api/admin/ai/settings');
      final s = (res is Map ? res['settings'] : null) as Map?;
      if (!mounted) return;
      setState(() {
        _ready = s != null && s['enabled'] == true && s['hasApiKey'] == true && (s['model'] ?? '').toString().isNotEmpty;
        _voice = s != null && s['voiceEnabled'] == true;
        _loadingSettings = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingSettings = false);
    }
  }

  void _scrollDown() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 200), curve: Curves.easeOut);
      }
    });
  }

  Future<void> _send(String raw) async {
    final text = raw.trim();
    if (text.isEmpty || _busy) return;
    setState(() {
      _messages.add(_Msg(true, text));
      _busy = true;
      _input.clear();
    });
    _scrollDown();
    try {
      final history = [
        for (final m in _messages.where((m) => !m.isError)) {'role': m.fromUser ? 'user' : 'assistant', 'content': m.text},
      ];
      final res = await _api.postLong('/api/admin/ai/chat', data: {'messages': history}, timeout: const Duration(minutes: 2));
      final reply = (res is Map ? res['reply'] : null)?.toString() ?? '';
      if (!mounted) return;
      setState(() => _messages.add(_Msg(false, reply.isEmpty ? 'AI tidak memberi jawaban.' : reply)));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _messages.add(_Msg(false, e.message, isError: true)));
    } finally {
      if (mounted) setState(() => _busy = false);
      _scrollDown();
    }
  }

  Future<void> _toggleRecord() async {
    final rec = _recorder ??= AudioRecorder();
    if (_recording) {
      final path = await rec.stop();
      if (!mounted) return;
      setState(() => _recording = false);
      if (path == null) return;
      await _transcribeAndSend(path);
      return;
    }
    if (!await rec.hasPermission()) {
      if (!mounted) return;
      setState(() => _messages.add(_Msg(false, 'Izin mikrofon ditolak. Aktifkan di pengaturan aplikasi.', isError: true)));
      return;
    }
    final dir = await getTemporaryDirectory();
    await rec.start(const RecordConfig(encoder: AudioEncoder.aacLc), path: '${dir.path}/suara_ai.m4a');
    if (mounted) setState(() => _recording = true);
  }

  Future<void> _transcribeAndSend(String path) async {
    setState(() => _busy = true);
    try {
      final res = await _api.upload('/api/admin/ai/voice/transcribe', path, filename: 'suara.m4a');
      final text = (res is Map ? res['text'] : null)?.toString() ?? '';
      if (!mounted) return;
      setState(() => _busy = false);
      if (text.trim().isEmpty) {
        setState(() => _messages.add(_Msg(false, 'Suara tidak terbaca. Coba lagi.', isError: true)));
        return;
      }
      await _send(text);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _messages.add(_Msg(false, e.message, isError: true));
      });
    }
  }

  Future<void> _speak(String text) async {
    try {
      final bytes = await _api.postBytes('/api/admin/ai/voice/speak', data: {'text': text});
      final player = _player ??= AudioPlayer();
      await player.stop();
      await player.play(BytesSource(Uint8List.fromList(bytes)));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Asisten AI')),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: _loadingSettings
                  ? const Center(child: CircularProgressIndicator())
                  : !_ready
                      ? const Center(
                          child: Padding(
                            padding: EdgeInsets.all(24),
                            child: Text(
                              'Asisten AI belum aktif. Atur penyedia, API key, dan model di web admin: Pengaturan → Asisten AI.',
                              textAlign: TextAlign.center,
                            ),
                          ),
                        )
                      : _messages.isEmpty
                          ? const Center(
                              child: Padding(
                                padding: EdgeInsets.all(24),
                                child: Text('Tanyakan apa saja tentang data Salfanet Radius, misalnya jumlah pelanggan aktif atau cara mengatur fitur.', textAlign: TextAlign.center),
                              ),
                            )
                          : ListView.builder(
                              controller: _scroll,
                              padding: const EdgeInsets.all(12),
                              itemCount: _messages.length + (_busy ? 1 : 0),
                              itemBuilder: (context, i) {
                                if (i == _messages.length) {
                                  return const Padding(
                                    padding: EdgeInsets.all(8),
                                    child: Align(alignment: Alignment.centerLeft, child: SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))),
                                  );
                                }
                                final m = _messages[i];
                                return Align(
                                  alignment: m.fromUser ? Alignment.centerRight : Alignment.centerLeft,
                                  child: Container(
                                    margin: const EdgeInsets.symmetric(vertical: 4),
                                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                    constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.85),
                                    decoration: BoxDecoration(
                                      color: m.isError ? cs.errorContainer : (m.fromUser ? cs.primaryContainer : cs.surfaceContainerHighest),
                                      borderRadius: BorderRadius.circular(14),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Flexible(child: SelectableText(m.text)),
                                        if (!m.fromUser && !m.isError && _voice)
                                          IconButton(
                                            tooltip: 'Bacakan jawaban',
                                            visualDensity: VisualDensity.compact,
                                            icon: const Icon(Icons.volume_up_rounded, size: 20),
                                            onPressed: () => _speak(m.text),
                                          ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                            ),
            ),
            if (_ready)
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 4, 8, 8),
                child: Row(
                  children: [
                    if (_voice)
                      IconButton.filledTonal(
                        tooltip: _recording ? 'Berhenti merekam' : 'Rekam suara',
                        onPressed: _busy ? null : _toggleRecord,
                        style: _recording ? IconButton.styleFrom(backgroundColor: cs.error, foregroundColor: cs.onError) : null,
                        icon: Icon(_recording ? Icons.stop_rounded : Icons.mic_rounded),
                      ),
                    Expanded(
                      child: TextField(
                        controller: _input,
                        minLines: 1,
                        maxLines: 4,
                        textInputAction: TextInputAction.send,
                        onSubmitted: _send,
                        decoration: const InputDecoration(hintText: 'Tulis pertanyaan…', border: OutlineInputBorder()),
                      ),
                    ),
                    const SizedBox(width: 4),
                    IconButton.filled(
                      tooltip: 'Kirim',
                      onPressed: _busy ? null : () => _send(_input.text),
                      icon: const Icon(Icons.send_rounded),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
