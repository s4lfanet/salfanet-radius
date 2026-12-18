// Fictional sample data for trying the application in a browser. Run after the
// repository seeder on an empty local database; adds rows only.
//
//   DATABASE_URL=… [CHR_PASSWORD=…] node demo-seed.mjs

import './guard.mjs';
import { PrismaClient } from '@prisma/client';

const url = new URL(process.env.DATABASE_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
  throw new Error('Refusing to run against a database that is not on this machine');
}
const prisma = new PrismaClient();

const now = new Date();
const daysFromNow = (n) => new Date(now.getTime() + n * 86_400_000);
const chr = process.env.CHR_PASSWORD;

const areas = [['demo_area_1', 'Perum Melati'], ['demo_area_2', 'Dusun Krajan'], ['demo_area_3', 'Ruko Pasar Baru']];
await prisma.pppoeArea.createMany({ data: areas.map(([id, name]) => ({ id, name })), skipDuplicates: true });

const plans = [['demo_plan_10', 'Paket 10 Mbps', 150000, 10], ['demo_plan_20', 'Paket 20 Mbps', 220000, 20], ['demo_plan_50', 'Paket 50 Mbps', 350000, 50]];
await prisma.pppoeProfile.createMany({
  data: plans.map(([id, name, price, speed]) => ({ id, name, price, downloadSpeed: speed, uploadSpeed: speed / 2, groupName: id })),
  skipDuplicates: true,
});
await prisma.hotspotProfile.createMany({
  data: [
    { id: 'demo_hs_1', name: 'Voucher 1 Hari', costPrice: 2000, sellingPrice: 3000, speed: '5M/5M', validityValue: 1, validityUnit: 'DAYS' },
    { id: 'demo_hs_7', name: 'Voucher 7 Hari', costPrice: 10000, sellingPrice: 15000, speed: '5M/5M', validityValue: 7, validityUnit: 'DAYS' },
  ],
  skipDuplicates: true,
});

await prisma.router.createMany({
  data: [{
    id: 'demo_router', name: 'Router Pusat (CHR lokal)', shortname: 'pusat', nasname: '127.0.0.1', ipAddress: '127.0.0.1',
    port: Number(process.env.CHR_PORT || 18728), username: 'admin', password: chr ?? null, secret: 'demo-secret', authMode: 'local',
  }],
  skipDuplicates: true,
});
await prisma.installer.createMany({ data: [{ id: 'demo_installer', name: 'Tim Lapangan A' }], skipDuplicates: true });

// The first two usernames have live sessions on the CHR from chr-setup.mjs.
const people = [
  ['user1', 'Budi Santoso', 'active', -2], ['cust-online', 'Siti Rahayu', 'active', 12], ['andi-wijaya', 'Andi Wijaya', 'active', 20],
  ['dewi-lestari', 'Dewi Lestari', 'isolated', -5], ['rudi-hartono', 'Rudi Hartono', 'active', 3], ['maya-sari', 'Maya Sari', 'blocked', -30],
  ['agus-salim', 'Agus Salim', 'active', 25], ['rina-wati', 'Rina Wati', 'isolated', -1],
];
for (const [n, [username, name, status, due]] of people.entries()) {
  const plan = plans[n % plans.length];
  const id = `demo_cust_${n}`;
  await prisma.pppoeUser.createMany({
    data: [{
      id, username, name, status, password: 'demo-pass', customerId: `1000000${n}`, phone: `62812000000${n}`, address: `Jl. Contoh No. ${n + 1}`,
      areaId: areas[n % areas.length][0], profileId: plan[0], routerId: 'demo_router', installerId: n % 2 ? 'demo_installer' : null,
      createdAt: daysFromNow(-90 + n), expiredAt: daysFromNow(due),
    }],
    skipDuplicates: true,
  });
  const paid = status === 'active' && due > 0;
  await prisma.invoice.createMany({
    data: [{
      id: `demo_inv_${n}`, invoiceNumber: `INV-DEMO-${String(n + 1).padStart(4, '0')}`, userId: id, amount: plan[2],
      status: paid ? 'PAID' : due < 0 ? 'OVERDUE' : 'PENDING', dueDate: daysFromNow(due), paidAt: paid ? daysFromNow(-3) : null,
      customerName: name, customerUsername: username,
    }],
    skipDuplicates: true,
  });
}
// What the admin shell and the dashboard cards show.
await prisma.notification.createMany({
  data: [
    ['demo_nt_1', 'new_registration', 'Pendaftaran baru', 'Calon pelanggan Hendra Gunawan mendaftar', -1],
    ['demo_nt_2', 'payment_received', 'Pembayaran diterima', 'Budi Santoso membayar tagihan', -2],
    ['demo_nt_3', 'invoice_overdue', 'Tagihan jatuh tempo', 'Dewi Lestari menunggak 5 hari', -5],
  ].map(([id, type, title, message, day]) => ({ id, type, title, message, createdAt: daysFromNow(day) })),
  skipDuplicates: true,
});
await prisma.registrationRequest.createMany({
  data: [{
    id: 'demo_reg_1', name: 'Hendra Gunawan', phone: '628130000001', address: 'Jl. Mawar No. 7', profileId: 'demo_plan_20',
    areaId: 'demo_area_1', installationFee: '150000', createdAt: daysFromNow(-1), updatedAt: daysFromNow(-1),
  }],
  skipDuplicates: true,
});
await prisma.manualPayment.createMany({
  data: [{
    id: 'demo_mp_1', userId: 'demo_cust_3', invoiceId: 'demo_inv_3', amount: '220000', paymentDate: daysFromNow(-1), bankName: 'BCA',
    accountName: 'Dewi Lestari', createdAt: daysFromNow(-1), updatedAt: daysFromNow(-1),
  }],
  skipDuplicates: true,
});
await prisma.transactionCategory.createMany({
  data: [{ id: 'demo_cat_in', name: 'Pembayaran demo', type: 'INCOME' }, { id: 'demo_cat_out', name: 'Operasional demo', type: 'EXPENSE' }],
  skipDuplicates: true,
});
await prisma.transaction.createMany({
  data: [[0, 'INCOME', 350000], [-1, 'INCOME', 220000], [-2, 'EXPENSE', 120000], [-4, 'INCOME', 150000], [-9, 'INCOME', 350000], [-12, 'EXPENSE', 90000], [-20, 'INCOME', 220000]]
    .map(([day, type, amount], n) => ({
      id: `demo_tx_${n}`, categoryId: type === 'INCOME' ? 'demo_cat_in' : 'demo_cat_out', type, amount, description: 'demo', date: daysFromNow(day),
    })),
  skipDuplicates: true,
});
console.log(`demo data ready: ${people.length} customers, ${plans.length} plans`);
await prisma.$disconnect();
