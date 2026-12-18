// Rows behind the dashboard cards: vouchers in every state, agent sales,
// accounting sessions, authentication log and activity. Times are relative to
// now so "today" and "this month" always have something in them.

export async function seedDashboard(prisma, at) {
  const ago = (hours) => new Date(Date.now() - hours * 3_600_000);
  const voucher = (code, status, extra) => ({
    id: `v_${code}`, code, profileId: 'hs_big', status, createdAt: at(1), ...extra,
  });

  await prisma.hotspotVoucher.createMany({
    data: [
      voucher('WAIT01', 'WAITING', {}),
      voucher('WAIT02', 'WAITING', { agentId: 'agent' }),
      voucher('SOLD01', 'ACTIVE', { createdAt: ago(5), firstLoginAt: ago(1), agentId: 'agent', expiresAt: ago(-24) }),
      voucher('SOLD02', 'EXPIRED', { createdAt: ago(5), firstLoginAt: ago(2), profileId: 'hs_zero', agentId: 'agent' }),
      voucher('OLD001', 'EXPIRED', { firstLoginAt: ago(24 * 40), agentId: 'agent_off' }),
      // Logged in, no accounting row yet, and the router sees it: counted once.
      voucher('user1', 'ACTIVE', { firstLoginAt: ago(3), expiresAt: null }),
      // Same, but the router does not know it.
      voucher('GHOST1', 'ACTIVE', { firstLoginAt: ago(3) }),
      voucher('ONLINE', 'ACTIVE', { firstLoginAt: ago(1) }),
    ],
  });

  const session = (n, username, extra) => ({
    acctsessionid: `d${n}`, acctuniqueid: `du${n}`, username, nasipaddress: '10.0.0.1', calledstationid: '', callingstationid: '',
    acctterminatecause: '', framedipaddress: `10.2.0.${n}`, acctstarttime: ago(1), ...extra,
  });
  await prisma.radacct.createMany({
    data: [
      session(1, 'ONLINE', { acctinputoctets: 3_221_225_472n, acctoutputoctets: 9_663_676_416n }),
      // Accounting name with a realm; the customer is plain "user2".
      session(2, 'user2@isp.example', {}),
      session(3, 'ghost-user', {}),
      session(4, 'GHOST1', { acctstoptime: ago(10), acctstarttime: ago(30), acctinputoctets: 1_048_576n, acctoutputoctets: 524_288n }),
      session(5, 'user1', { acctstarttime: ago(24 * 3), acctstoptime: ago(24 * 3 - 1), acctinputoctets: 123_456_789n, acctoutputoctets: 987_654_321n, groupname: 'hotspot' }),
    ],
  });

  await prisma.radpostauth.createMany({
    data: [
      { username: 'user1', pass: '', reply: 'Access-Accept', authdate: ago(1) },
      { username: 'user1', pass: '', reply: 'Access-Accept', authdate: ago(2) },
      { username: 'bad', pass: '', reply: 'Access-Reject', authdate: ago(1) },
      { username: 'old', pass: '', reply: 'Access-Reject', authdate: ago(24 * 5) },
    ],
  });
  await prisma.activityLog.createMany({
    data: [1, 2, 3].map((n) => ({ id: `al_${n}`, username: 'super', action: 'LOGIN', description: `Aktivitas ${n} ✓`, module: 'auth', status: n === 2 ? 'warning' : 'success', createdAt: ago(n) })),
  });
}
