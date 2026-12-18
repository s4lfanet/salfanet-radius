// Notifications, manual payments, registrations, settlements and ledger rows,
// with every branch of the dashboard's "who settled this" wording.

export async function seedActivity(prisma, at) {
  const utc = (text) => new Date(text);
  const daysAgo = (n, hour = 5) => {
    const d = new Date(Date.now() - n * 86_400_000);
    d.setUTCHours(hour, 0, 0, 0);
    return d;
  };

  await prisma.notification.createMany({
    data: [
      { id: 'nt_1', type: 'new_registration', title: 'Daftar', message: 'baris 1\nbaris 2', link: '/admin/x', createdAt: at(1) },
      { id: 'nt_2', type: 'payment_received', title: 'Bayar', message: '✓', isRead: true, createdAt: at(2) },
      { id: 'nt_3', type: 'payment_received', title: 'Bayar 2', message: 'm', createdAt: at(3) },
    ],
  });

  const registration = (n, status, extra) => ({
    id: `reg_${n}`, name: `Calon ${n}`, phone: `62870000000${n}`, address: 'Jl. Uji', profileId: 'plan_min', status, createdAt: at(n), updatedAt: at(n), ...extra,
  });
  await prisma.registrationRequest.createMany({
    data: [
      registration(1, 'PENDING', { email: 'a_b@example.invalid', latitude: -7, longitude: 112.5, installationFee: '150000.00' }),
      registration(2, 'APPROVED', { areaId: 'area_b', invoiceId: 'inv_0', installationFee: '0.00', referralCode: 'ABC' }),
      registration(3, 'ACTIVE', { pppoeUserId: 'cust_1', installationFee: '1250.50', idCardNumber: '1', idCardPhoto: '/u/k.jpg' }),
      registration(4, 'REJECTED', { rejectionReason: 'di luar area' }),
      registration(5, 'LAINNYA', {}),
    ],
  });

  const manual = (n, status, extra) => ({
    id: `mp_${n}`, userId: 'cust_1', invoiceId: 'inv_1', amount: '101111.00', paymentDate: at(n), bankName: 'BCA', accountName: 'Pengirim', status, createdAt: at(n), updatedAt: at(n), ...extra,
  });
  await prisma.manualPayment.createMany({
    data: [
      manual(1, 'APPROVED', { approvedBy: 'super', approvedAt: at(2) }),
      manual(2, 'PENDING', { userId: 'cust_2', invoiceId: 'inv_2', amount: '102222.50', accountNumber: '123', receiptImage: '/u/r.jpg', notes: 'n' }),
      manual(3, 'REJECTED', { rejectionReason: 'buram', createdAt: utc('2026-01-31T17:00:00Z') }),
    ],
  });

  // One paid invoice per way of settling it. inv_1 and inv_3 already exist.
  await prisma.paymentGateway.create({ data: { id: 'gw_1', name: 'Gerbang Uji', provider: 'tripay', createdAt: at(1), updatedAt: at(1) } });
  const paid = (id, hours, extra) => ({
    id, invoiceNumber: id.toUpperCase(), amount: 50000, status: 'PAID', dueDate: at(1), paidAt: utc(`2026-04-01T0${hours}:00:00Z`), createdAt: at(1), updatedAt: at(1), ...extra,
  });
  await prisma.invoice.createMany({
    data: [
      paid('pa_online', 1, { userId: 'cust_1' }),
      paid('pa_transfer', 2, { userId: 'cust_2' }),
      paid('pa_collector', 3, { userId: 'cust_3', paidById: 'collector' }),
      paid('pa_admin', 4, { customerName: 'Tanpa akun', paidById: 'super' }),
      paid('pa_ghost', 5, { paidById: 'hilang' }),
      paid('pa_plain', 6, { customerName: '' }),
    ],
  });
  await prisma.payment.create({ data: { id: 'pay_1', invoiceId: 'pa_online', amount: 50000, method: 'qris', gatewayId: 'gw_1', status: 'completed', createdAt: at(1) } });
  await prisma.manualPayment.create({ data: manual(4, 'APPROVED', { invoiceId: 'pa_transfer', userId: 'cust_2', bankName: 'BNI', approvedBy: 'finance', approvedAt: at(4) }) });

  await prisma.transactionCategory.createMany({ data: [{ id: 'cat_in', name: 'Uji masuk', type: 'INCOME' }, { id: 'cat_out', name: 'Uji keluar', type: 'EXPENSE' }] });
  const ledger = (n, type, amount, date) => ({ id: `tx_${n}`, categoryId: type === 'INCOME' ? 'cat_in' : 'cat_out', type, amount, description: 'uji', date });
  await prisma.transaction.createMany({
    data: [
      ledger(1, 'INCOME', 100000, daysAgo(0, 0)), ledger(2, 'EXPENSE', 40000, daysAgo(1)),
      // 17:00 UTC is already the next day in Jakarta.
      ledger(3, 'INCOME', 7000, daysAgo(2, 17)), ledger(4, 'INCOME', 5000, daysAgo(8)),
      ledger(5, 'INCOME', 3000, daysAgo(40)), ledger(6, 'EXPENSE', 2000, daysAgo(100)), ledger(7, 'INCOME', 1000, daysAgo(170)),
    ],
  });
}
