class TechnicianUser {
  TechnicianUser({required this.id, required this.name, this.phone, this.email});

  final String id;
  final String name;
  final String? phone;
  final String? email;

  /// Session payload of GET /api/technician/auth/session: { technician: {...} }.
  factory TechnicianUser.fromJson(Map<String, dynamic> json) {
    return TechnicianUser(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? json['username'] ?? '').toString(),
      phone: (json['phoneNumber'] ?? json['phone'])?.toString(),
      email: json['email']?.toString(),
    );
  }
}
