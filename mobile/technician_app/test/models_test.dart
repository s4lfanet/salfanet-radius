import 'package:flutter_test/flutter_test.dart';
import 'package:technician_app/models/technician_user.dart';

void main() {
  test('TechnicianUser reads the session payload', () {
    final u = TechnicianUser.fromJson({'id': 't1', 'name': 'Budi', 'phoneNumber': '62812', 'email': 'b@x.id'});
    expect(u.id, 't1');
    expect(u.name, 'Budi');
    expect(u.phone, '62812');
    expect(u.email, 'b@x.id');
  });

  test('TechnicianUser falls back to username and tolerates missing fields', () {
    final u = TechnicianUser.fromJson({'username': 'budi'});
    expect(u.id, '');
    expect(u.name, 'budi');
    expect(u.phone, isNull);
  });
}
