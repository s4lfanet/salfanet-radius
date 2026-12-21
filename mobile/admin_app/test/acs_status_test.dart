// Status perangkat ACS: API mengirim "Online"/"Offline"/"Unknown"; APK harus membacanya tanpa peduli huruf besar.
import 'package:admin_app/features/resources/genieacs_resources.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('status dari API (huruf besar di awal) terbaca online', () {
    expect(acsIsOnline({'status': 'Online'}), isTrue);
    expect(acsIsOnline({'status': 'online'}), isTrue);
    expect(acsIsOnline({'status': ' ONLINE '}), isTrue);
  });

  test('Offline, Unknown, kosong, dan bukan teks dianggap offline', () {
    expect(acsIsOnline({'status': 'Offline'}), isFalse);
    expect(acsIsOnline({'status': 'Unknown'}), isFalse);
    expect(acsIsOnline({'status': null}), isFalse);
    expect(acsIsOnline({}), isFalse);
    expect(acsIsOnline({'status': 1}), isFalse);
  });
}
