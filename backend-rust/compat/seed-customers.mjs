// Customers covering every way the online flag can be decided, and every
// relation the customer endpoints return. With CHR_PASSWORD set, one router is
// a real MikroTik prepared by chr-setup.mjs.

export async function seedCustomers(prisma, at) {
  const chr = process.env.CHR_PASSWORD;
  if (chr) {
    await prisma.router.create({
      data: {
        id: 'nas_chr', name: 'CHR', shortname: 'chr', nasname: '127.0.0.1', ipAddress: '127.0.0.1', port: Number(process.env.CHR_PORT || 18728),
        username: 'admin', password: chr, secret: 's-chr', createdAt: at(9), updatedAt: at(9),
      },
    });
  }

  const utc = (text) => new Date(text);
  await prisma.networkODP.create({
    data: {
      id: 'odp_1', name: 'ODP-01', latitude: -7, longitude: 112.25, portCount: 8, fbtTapLoss: '10.50', fbtThroughLoss: '0.00',
      customRouteWaypoints: [{ lat: -7, lng: 112.5 }], createdAt: at(1), updatedAt: at(2),
    },
  });
  await prisma.pppoeCustomer.create({
    data: { id: 'pc_1', customerId: '75258953', name: 'Induk', phone: '628500000001', email: null, createdAt: at(1), updatedAt: at(1) },
  });

  const base = (id, username, day, extra) => ({
    id, username, password: 'x', name: `Pelanggan ${username}`, phone: `6286${day}000000`, createdAt: at(day), updatedAt: at(day), ...extra,
  });
  await prisma.pppoeUser.createMany({
    data: [
      // Only the router knows this one is online.
      base('cust_live', 'cust-online', 11, { routerId: chr ? 'nas_chr' : null, areaId: 'area_c', status: 'active' }),
      // Open radacct row.
      base('cust_acct', 'acct-online', 12, {
        routerId: 'nas_1', profileId: 'plan_full', status: 'isolated', pppoeCustomerId: 'pc_1', registeredByTechnicianId: 'tech', installerId: 'ins_off',
        latitude: -7, longitude: 112, balance: 25000, discount: null, billingDay: null, subscriptionType: 'PREPAID', connectionType: 'STATIC_IP',
        expiredAt: utc('2026-12-31T16:59:59.999Z'), installDate: at(3), installationPhotos: ['/uploads/a.jpg'], comment: 'catatan ✓', approvalStatus: 'approved', approvedBy: 'super', approvedAt: at(4),
      }),
      // Assigned to a router that refuses connections.
      base('cust_dead', 'dead-router', 13, { routerId: 'nas_2', status: 'blocked' }),
      base('cust_stop', 'stopped-one', 14, { status: 'stop', routerId: chr ? 'nas_chr' : null }),
      base('cust_pending', 'pending-one', 15, { status: 'pending_approval' }),
    ],
  });
  await prisma.odpCustomerAssignment.create({
    data: { id: 'oda_1', customerId: 'cust_acct', odpId: 'odp_1', portNumber: 3, distance: 1, notes: null, createdAt: at(1), updatedAt: at(1) },
  });

  const session = (n, username, extra) => ({
    acctsessionid: `s${n}`, acctuniqueid: `u${n}`, username, nasipaddress: '10.0.0.1', calledstationid: '', callingstationid: 'AA:BB:CC:00:11:22',
    acctterminatecause: '', framedipaddress: `10.1.0.${n}`, ...extra,
  });
  await prisma.radacct.createMany({
    data: [
      session(1, 'acct-online', { acctstarttime: utc('2026-02-01T08:00:00Z'), acctinputoctets: 9_000_000_000n, acctoutputoctets: null, acctsessiontime: 3600 }),
      session(2, 'acct-online', { acctstarttime: utc('2026-02-02T08:00:00Z'), acctinputoctets: 5n, acctoutputoctets: 7n, acctsessiontime: null }),
      session(3, 'dead-router', { acctstarttime: utc('2026-02-01T08:00:00Z'), acctstoptime: utc('2026-02-01T09:00:00Z') }),
    ],
  });
}
