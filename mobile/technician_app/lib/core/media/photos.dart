import 'package:image_picker/image_picker.dart';

import '../api/api_client.dart';

/// Takes a photo with the camera, or picks one from the gallery. Null when cancelled.
/// The camera permission is asked by the system when the camera opens.
Future<String?> pickPhoto({bool camera = true}) async {
  final shot = await ImagePicker().pickImage(
    source: camera ? ImageSource.camera : ImageSource.gallery,
    imageQuality: 75,
    maxWidth: 1600,
  );
  return shot?.path;
}

/// Uploads a photo to /api/technician/upload and returns its server path.
/// [type] is one of ticket, idCard, installation.
Future<String> uploadPhoto(String path, String type) async {
  final res = await ApiClient.instance.postForm('/api/technician/upload', {'type': type}, filePath: path, fileField: 'file');
  final url = res is Map ? res['url'] : null;
  if (url is! String) throw ApiException('Foto gagal diunggah.');
  return url;
}
