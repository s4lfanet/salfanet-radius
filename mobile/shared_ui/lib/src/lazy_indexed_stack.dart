import 'package:flutter/material.dart';

/// IndexedStack yang membangun tab baru saat pertama kali dibuka.
///
/// Tab yang sudah pernah dibuka tetap hidup (state dan scroll terjaga), sama
/// seperti IndexedStack biasa. Tab yang belum dibuka tidak dibangun, sehingga
/// tidak memuat data dan tidak membuat widget yang tidak dilihat siapa pun.
class LazyIndexedStack extends StatefulWidget {
  const LazyIndexedStack({super.key, required this.index, required this.children});

  final int index;
  final List<Widget> children;

  @override
  State<LazyIndexedStack> createState() => _LazyIndexedStackState();
}

class _LazyIndexedStackState extends State<LazyIndexedStack> {
  final Set<int> _built = {};

  @override
  void initState() {
    super.initState();
    _built.add(widget.index);
  }

  @override
  void didUpdateWidget(LazyIndexedStack old) {
    super.didUpdateWidget(old);
    _built.add(widget.index);
  }

  @override
  Widget build(BuildContext context) {
    return IndexedStack(
      index: widget.index,
      children: [
        for (var i = 0; i < widget.children.length; i++) _built.contains(i) ? widget.children[i] : const SizedBox.shrink(),
      ],
    );
  }
}
