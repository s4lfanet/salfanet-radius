// Edge cases for the read endpoints: nulls, zero quotas, integral floats,
// non-ASCII names, shared VPN clients, and roles with partial access.

import { seedActivity } from './seed-activity.mjs';
import { seedCustomers } from './seed-customers.mjs';
import { seedDashboard } from './seed-dashboard.mjs';

export async function seedCatalog(prisma) {
  const at = (day) => new Date(Date.UTC(2026, 0, day, 3, 4, 5, day === 1 ? 0 : 678));

  await prisma.permission.createMany({
    data: ['customers.view', 'hotspot.view', 'routers.view', 'vouchers.view']
      .map((key) => ({ id: `p_${key}`, key, name: key, category: 'TEST' })),
  });
  const readers = { reader_customers: 'customers.view', reader_hotspot: 'hotspot.view', reader_routers: 'routers.view', reader_vouchers: 'vouchers.view' };
  for (const [id, key] of Object.entries(readers)) {
    await prisma.adminUser.create({ data: { id, username: id, password: 'unused', name: id, role: 'VIEWER' } });
    await prisma.userPermission.create({ data: { id: `up_${id}`, userId: id, permissionId: `p_${key}` } });
  }

  await prisma.pppoeArea.createMany({
    data: [
      { id: 'area_b', name: 'Beringin', description: null, createdAt: at(1), updatedAt: at(2) },
      { id: 'area_a', name: 'ánggrek <blok> & "satu"', description: 'Baris\nbaru ✓', isActive: false, createdAt: at(3), updatedAt: at(3) },
      { id: 'area_c', name: 'Cemara', createdAt: at(2), updatedAt: at(2) },
    ],
  });

  const plan = { downloadSpeed: 20, uploadSpeed: 10, groupName: 'g20', price: 150000 };
  await prisma.pppoeProfile.createMany({
    data: [
      { ...plan, id: 'plan_min', name: 'Minimal', createdAt: at(1), updatedAt: at(1) },
      {
        ...plan, id: 'plan_full', name: 'Lengkap', createdAt: at(5), updatedAt: at(6), description: 'semua kolom', rateLimit: '20M/10M 40M/20M',
        mikrotikProfileName: 'mk', ipPoolName: 'pool', ipPoolRange: '10.0.0.2-10.0.0.9', localAddress: '10.0.0.1', radiusPoolName: 'rp',
        lastRouterId: 'nas_1', hpp: 0, ppnActive: true, ppnRate: 12, isActive: false, hiddenFromPublic: true, lastSyncAt: at(7),
        syncedToRadius: true, validityUnit: 'DAYS', validityValue: 30, sharedUser: false,
      },
    ],
  });

  const voucher = { costPrice: 2000, sellingPrice: 3000, speed: '5M/5M', validityValue: 1, validityUnit: 'DAYS' };
  await prisma.hotspotProfile.createMany({
    data: [
      { ...voucher, id: 'hs_null', name: 'Tanpa kuota', usageQuota: null, createdAt: at(1), updatedAt: at(1) },
      { ...voucher, id: 'hs_zero', name: 'Kuota nol', usageQuota: 0n, createdAt: at(2), updatedAt: at(2) },
      { ...voucher, id: 'hs_big', name: 'Kuota besar', usageQuota: 5368709120n, usageDuration: 90, usageDurationUnit: 'MINUTES', groupProfile: 'vip', agentAccess: false, eVoucherAccess: false, createdAt: at(3), updatedAt: at(4) },
    ],
  });

  await prisma.vpnServer.create({ data: { id: 'vpns', name: 'VPS', host: '203.0.113.1', username: 'u', password: 'p', subnet: '10.200.0.0/24', createdAt: at(1), updatedAt: at(1) } });
  const vpn = (id, name, vpnIp, extra = {}) => ({ id, name, vpnIp, vpnServerId: 'vpns', username: id, password: 'vpnpw', createdAt: at(1), updatedAt: at(1), ...extra });
  await prisma.vpnClient.createMany({
    data: [
      vpn('vpn_shared', 'Zeta', '10.200.0.2'),
      vpn('vpn_own', 'Alfa', '10.200.0.3', { apiUsername: 'api', apiPassword: '', isRadiusServer: true }),
      vpn('vpn_unused', 'Mu', '10.200.0.4'),
    ],
  });
  const nas = (id, day, extra = {}) => ({ id, name: id, nasname: `192.0.2.${day}`, shortname: id, ipAddress: '127.0.0.1', port: 1, secret: `s-${id}`, createdAt: at(day), updatedAt: at(day), ...extra });
  await prisma.router.createMany({
    data: [
      nas('nas_1', 1, { vpnClientId: 'vpn_shared', username: 'admin1', password: 'pw1', latitude: -7, longitude: 112.5 }),
      nas('nas_2', 2, { vpnClientId: 'vpn_shared', username: 'admin2', password: null, ports: 0, latitude: 0, longitude: -0.000125 }),
      nas('nas_3', 3, { vpnClientId: 'vpn_own', username: 'admin3', password: 'pw3', isActive: false, authMode: 'local', description: 'd', community: 'public', server: 'srv', type: 'other' }),
      nas('nas_4', 4),
    ],
  });

  const customer = (n, extra) => ({ id: `cust_${n}`, username: `user${n}`, password: 'x', name: `User ${n}`, phone: `62840000000${n}`, createdAt: at(n), updatedAt: at(n), ...extra });
  await prisma.pppoeUser.createMany({
    data: [customer(1, { areaId: 'area_b', profileId: 'plan_min' }), customer(2, { areaId: 'area_b', profileId: 'plan_full', status: 'stop' }), customer(3, { areaId: 'area_a' })],
  });

  await seedInvoices(prisma, at);
  await seedCustomers(prisma, at);
  await seedActivity(prisma, at);
  await seedDashboard(prisma, at);

  return Object.keys(readers);
}

// Installers and invoices, with times that fall on a company-local month edge.
async function seedInvoices(prisma, at) {
  const installer = (id, name, isActive, extra = {}) => ({ id, name, isActive, createdAt: at(1), updatedAt: at(1), ...extra });
  await prisma.installer.createMany({
    data: [
      installer('ins_z', 'zainal', true),
      installer('ins_andi', 'Andi', true, { technicianId: 'tech' }),
      installer('ins_accent', 'ánton', true),
      installer('ins_off', 'Budi', false),
    ],
  });
  await prisma.pppoeUser.update({ where: { id: 'cust_1' }, data: { installerId: 'ins_z', customerId: '10000001', email: 'a@example.invalid', updatedAt: at(1) } });
  await prisma.pppoeUser.update({ where: { id: 'cust_2' }, data: { installerId: 'ins_andi', updatedAt: at(1) } });
  await prisma.pppoeUser.create({
    data: { id: 'cust_4', username: 'persen_%_garis', password: 'x', name: 'Diskon 100% _asli_ \\ miring', phone: '628400000004', installerId: 'ins_accent', createdAt: at(1), updatedAt: at(1) },
  });

  const utc = (text) => new Date(text);
  const rows = [
    { userId: 'cust_1', status: 'PENDING', dueDate: utc('2026-01-31T16:59:59.999Z') },
    { userId: 'cust_1', status: 'PAID', dueDate: utc('2026-01-31T17:00:00.000Z'), paidAt: utc('2026-02-28T16:59:59.999Z'), taxRate: '11.00', baseAmount: 100000, paymentMethod: 'cash', paidById: 'collector', collectorProof: 'data:image/png;base64,AAAA' },
    { userId: 'cust_2', status: 'OVERDUE', dueDate: utc('2026-02-28T16:59:59.999Z'), taxRate: '11.50', notes: 'catatan', sentReminders: '[-3]' },
    { userId: 'cust_3', status: 'PAID', dueDate: utc('2026-02-28T17:00:00.000Z'), paidAt: utc('2026-03-01T00:00:00.000Z'), taxRate: '0.00' },
    { userId: 'cust_4', status: 'CANCELLED', dueDate: utc('2026-02-10T05:00:00.000Z'), invoiceType: 'INSTALLATION', addonAmount: 5000 },
    { userId: null, status: 'PENDING', dueDate: utc('2027-01-15T05:00:00.000Z'), customerName: 'Tanpa Akun', customerPhone: '62899', customerUsername: 'lepas' },
    { userId: 'cust_2', status: 'PENDING', dueDate: utc('2026-02-15T05:00:00.000Z'), invoiceType: 'RENEWAL' },
  ];
  for (const [n, row] of rows.entries()) {
    await prisma.invoice.create({
      data: { id: `inv_${n}`, invoiceNumber: `INV-202601-${n}`, amount: 100000 + n * 1111, createdAt: at(n + 1), updatedAt: at(n + 2), ...row },
    });
  }
  // Written as text so the stored JSON keeps "1.0" and "2.50".
  await prisma.$executeRawUnsafe(`UPDATE invoices SET additionalFees = '{"items":[{"name":"kabel","amount":1.0,"rate":2.50,"big":9007199254740993}],"empty":null}' WHERE id = 'inv_2'`);
}
