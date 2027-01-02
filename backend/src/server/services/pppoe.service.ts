/**
 * PPPoE User service â€” business logic extracted from route handlers.
 * All DB mutations, RADIUS sync, notifications and activity logging live here.
 */

import { installerIdForTechnician, installerUserWhere, parseInstallerFilter, validateInstallerId } from '@/server/services/installer.service';
import { prisma } from '@/server/db/client';
import type { Prisma } from '@prisma/client';
import { invoiceFilterWhere, type InvoiceFilter } from '@/server/services/customer-filters';
import { getCollectorScope, scopeWhere } from '@/server/auth/collector-scope';
import { logActivity } from '@/server/services/activity-log.service';
import { shouldCreatePppSecret, getMikrotikProfileName } from '@/server/services/mikrotik/ppp-secret.service';
import { resolveOnlineUsernames } from '@/server/services/radius/online-status.service';
import { invalidateKey, CACHE_KEYS } from '@/server/cache/redis';
import { generateUniqueReferralCode } from '@/server/services/referral.service';
import { generateInvoiceNumber } from '@/server/services/billing/invoice.service';
import { randomBytes } from 'crypto';
import type { NextRequest } from 'next/server';
import type { Session } from 'next-auth';
import { companyDate, endOfCompanyDay, isolirDateAfterPayment } from '@/server/services/billing/invoice-schedule';
import { quoteSignup, formatYMD } from '@/server/services/billing/first-period-quote';
import { defaultPostpaidIsolirMode, isIsolirMode } from '@/server/services/billing/postpaid-isolir.service';

// ─── MAC address validation ──────────────────────────────────────────────────
/**
 * Detect placeholder/fake MAC addresses that should not be stored.
 * Returns true if the MAC is a placeholder (00:00:00:00:00:00, AA:BB:CC:DD:EE:FF, etc).
 */
function isPlaceholderMac(mac: string | null | undefined): boolean {
  if (!mac) return false;
  const normalized = mac.trim().toUpperCase();
  if (normalized === '') return false;
  const placeholders = [
    '00:00:00:00:00:00',
    'FF:FF:FF:FF:FF:FF',
    'AA:BB:CC:DD:EE:FF',
    '11:22:33:44:55:66',
    'DE:AD:BE:EF:DE:AD',
  ];
  if (placeholders.includes(normalized)) return true;
  // All zeros or all same hex pairs
  const parts = normalized.split(/[:-]/);
  if (parts.length === 6 && parts.every(p => p === parts[0])) return true;
  return false;
}

/**
 * Clean MAC address — return null if it's a placeholder or empty.
 */
function cleanMac(mac: string | null | undefined): string | null {
  if (!mac || !mac.trim()) return null;
  if (isPlaceholderMac(mac)) return null;
  return mac.trim();
}

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface CreatePppoeUserInput {
  username: string;
  password: string;
  profileId: string;
  pppoeCustomerId?: string;
  routerId?: string;
  areaId?: string;
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  latitude?: string | number;
  longitude?: string | number;
  ipAddress?: string;
  macAddress?: string;
  comment?: string;
  expiredAt?: string;
  subscriptionType?: string;
  billingDay?: string | number;
  postpaidIsolirMode?: string;
  idCardNumber?: string;
  idCardPhoto?: string;
  installationPhotos?: unknown;
  followRoad?: boolean;
  registeredAt?: string;
  autoIsolationEnabled?: boolean;
  firstInvoice?: 'none' | 'prorate' | 'full';
  /** One-off installation fee, billed on the first invoice. Postpaid: the first invoice is this fee only. */
  installationFee?: number | string;
  // PSB wizard fields
  odp?: string;
  discount?: number | string;
  discountNote?: string;
  installDate?: string;
  connectionType?: string;
  createPppSecret?: boolean;
  registeredByTechnicianId?: string;
  /** Instalatur; empty = "Belum ditentukan". Defaults to the PSB technician's installer. */
  installerId?: string | null;
}

export interface UpdatePppoeUserInput {
  id: string;
  username?: string;
  password?: string;
  profileId?: string;
  pppoeCustomerId?: string | null;
  routerId?: string | null;
  areaId?: string | null;
  installerId?: string | null;
  name?: string;
  phone?: string;
  email?: string | null;
  address?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  ipAddress?: string | null;
  macAddress?: string | null;
  comment?: string | null;
  expiredAt?: string;
  status?: string;
  subscriptionType?: string;
  billingDay?: string | number;
  postpaidIsolirMode?: string;
  autoRenewal?: boolean;
  autoIsolationEnabled?: boolean;
  idCardNumber?: string | null;
  idCardPhoto?: string | null;
  installationPhotos?: unknown;
  followRoad?: boolean;
  registeredAt?: string;
  discount?: number | string;
  discountNote?: string | null;
  connectionType?: string;  // PPPOE | STATIC_IP | HOTSPOT — changing this triggers MikroTik sync
  forceSyncMikrotik?: boolean;  // explicit "force sync" checkbox from the edit page
}

// â”€â”€â”€ List â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface ListPppoeUsersParams {
  status?: string | null;
  search?: string | null;
  profileId?: string | null;
  routerId?: string | null;
  areaId?: string | null;
  /** '' | 'all' | 'none' | installer id — see installer.service */
  installerId?: string | null;
  /** Pelanggan dalam wilayah tugas kolektor ini (area dan/atau router yang ditugaskan). */
  collectorId?: string | null;
  /** Status bayar dan rentang jatuh tempo tagihan; lihat customer-filters. */
  invoiceFilter?: InvoiceFilter | null;
  page?: number | null;
  limit?: number | null;
  sortBy?: string | null;
  sortOrder?: 'asc' | 'desc' | null;
}

export async function listPppoeUsers(params: ListPppoeUsersParams) {
  const whereClause: Record<string, unknown> = {};
  if (params.status) {
    whereClause.status = params.status;
  } else {
    // Exclude 'stop', 'pending_approval', and 'rejected' from default listing
    whereClause.status = { notIn: ['stop', 'pending_approval', 'rejected'] };
  }

  // Server-side search: username, name, phone, customerId
  if (params.search) {
    const q = params.search.trim();
    if (q) {
      whereClause.OR = [
        { username: { contains: q } },
        { name: { contains: q } },
        { phone: { contains: q } },
        { customerId: { contains: q } },
      ];
    }
  }

  // Server-side filters
  if (params.profileId) {
    whereClause.profileId = params.profileId;
  }
  if (params.routerId) {
    whereClause.routerId = params.routerId;
  }
  if (params.areaId) {
    whereClause.areaId = params.areaId;
  }
  Object.assign(whereClause, installerUserWhere(parseInstallerFilter(params.installerId)));

  // Filter kolektor dan tagihan digabung lewat AND agar tidak menimpa filter lain.
  const and: Prisma.pppoeUserWhereInput[] = [];
  if (params.collectorId) {
    const scope = await getCollectorScope(params.collectorId);
    // Kolektor tanpa wilayah tugas tidak punya pelanggan: hasil kosong, bukan semua pelanggan.
    and.push(scope ? scopeWhere(scope) : { id: { in: [] } });
  }
  const invoiceWhere = params.invoiceFilter ? invoiceFilterWhere(params.invoiceFilter) : null;
  if (invoiceWhere) and.push(invoiceWhere);
  if (and.length) whereClause.AND = and;

  // Pagination
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(500, Math.max(1, params.limit || 100));
  const skip = (page - 1) * limit;

  // Sorting
  const sortMap: Record<string, string> = {
    username: 'username',
    name: 'name',
    phone: 'phone',
    customerId: 'customerId',
    status: 'status',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    expiredAt: 'expiredAt',
  };
  const sortField = sortMap[params.sortBy || ''] || 'createdAt';
  const sortDir = params.sortOrder === 'asc' ? 'asc' : 'desc';

  const [users, total] = await Promise.all([
    prisma.pppoeUser.findMany({
      where: whereClause,
      include: {
        profile: true,
        router: true,
        area: true,
        odpAssignment: { include: { odp: true } },
        pppoeCustomer: { select: { id: true, customerId: true, name: true, phone: true, email: true } },
        registeredByTechnician: { select: { id: true, name: true } },
        installer: { select: { id: true, name: true, isActive: true } },
      },
      orderBy: { [sortField]: sortDir },
      skip,
      take: limit,
    }),
    prisma.pppoeUser.count({ where: whereClause }),
  ]);

  // Same online rule as the online-status endpoint and the detail view
  // (radius/online-status.service). Stopped users can't be online, so they
  // are left out of the MikroTik polling.
  const onlineSet = await resolveOnlineUsernames(users.filter(u => u.status !== 'stop'));

  const mappedUsers = users.map(user => ({ ...user, isOnline: onlineSet.has(user.username) }));

  // Ringkasan jumlah per status untuk seluruh pelanggan (tidak terpengaruh
  // pencarian/filter/halaman), dipakai kartu statistik di halaman daftar.
  const statusGroups = await prisma.pppoeUser.groupBy({
    by: ['status'],
    where: { status: { notIn: ['pending_approval', 'rejected'] } },
    _count: { _all: true },
  });
  const countOf = (st: string) => statusGroups.find(g => g.status === st)?._count._all ?? 0;
  const summary = {
    active: countOf('active'),
    isolated: countOf('isolated'),
    blocked: countOf('blocked'),
    stop: countOf('stop'),
    total: statusGroups.reduce((sum, g) => sum + g._count._all, 0),
  };

  return {
    users: mappedUsers,
    summary,
    count: mappedUsers.length,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

// â”€â”€â”€ Get one â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getPppoeUserById(id: string) {
  const user = await prisma.pppoeUser.findUnique({
    where: { id },
    include: {
      profile: true,
      router: true,
      area: { select: { id: true, name: true } },
      installer: { select: { id: true, name: true, isActive: true } },
    },
  });

  if (!user) return null;

  const activeSession = await prisma.radacct.findFirst({
    where: { username: user.username, acctstoptime: null },
    orderBy: { acctstarttime: 'desc' },
    select: {
      radacctid: true,
      acctstarttime: true,
      framedipaddress: true,
      nasipaddress: true,
      callingstationid: true,
      acctinputoctets: true,
      acctoutputoctets: true,
      acctsessiontime: true,
    },
  });

  // The detail view used to return no online flag at all, so the admin
  // app showed every customer as offline on their own detail page.
  const isOnline = user.status !== 'stop' && (activeSession != null || (await resolveOnlineUsernames([user])).has(user.username));

  // radacctid and the octet counters are BigInt columns; NextResponse.json
  // can't serialize BigInt, so returning them raw made this endpoint 500
  // for every customer with an open session (the detail page opened fine
  // only for customers who were offline).
  const session = activeSession
    ? {
        ...activeSession,
        radacctid: activeSession.radacctid.toString(),
        acctinputoctets: Number(activeSession.acctinputoctets ?? 0),
        acctoutputoctets: Number(activeSession.acctoutputoctets ?? 0),
      }
    : null;

  return { user: { ...user, isOnline }, activeSession: session };
}

// â”€â”€â”€ Create â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function createPppoeUser(
  data: CreatePppoeUserInput & { noPppoeAccount?: boolean; pendingApproval?: boolean },
  session: Session | null,
  request: NextRequest
) {
  const {
    password, profileId, pppoeCustomerId, routerId, areaId,
    email, address, latitude, longitude, ipAddress, macAddress, comment,
    expiredAt, subscriptionType, billingDay, postpaidIsolirMode, idCardNumber, idCardPhoto,
    installationPhotos, followRoad, registeredAt,
    odp, discount, discountNote, installDate, connectionType,
    registeredByTechnicianId,
  } = data;

  // Instalatur: chosen in the form, else the installer of the technician who
  // registered this customer (PSB), else "Belum ditentukan".
  const installerError = await validateInstallerId(data.installerId);
  if (installerError) throw Object.assign(new Error(installerError), { code: 'VALIDATION' });
  const installerId = data.installerId || (await installerIdForTechnician(registeredByTechnicianId));

  const noPppoeAccount = !!(data as any).noPppoeAccount;
  const pendingApproval = !!(data as any).pendingApproval;

  // Resolve name/phone: prefer explicit values, fall back to linked customer
  let resolvedName = data.name || '';
  let resolvedPhone = data.phone || '';
  if (pppoeCustomerId && (!resolvedName || !resolvedPhone)) {
    const linkedCustomer = await (prisma as any).pppoeCustomer.findUnique({
      where: { id: pppoeCustomerId },
      select: { name: true, phone: true },
    });
    if (linkedCustomer) {
      resolvedName = resolvedName || linkedCustomer.name;
      resolvedPhone = resolvedPhone || linkedCustomer.phone;
    }
  }
  if (!resolvedPhone) resolvedPhone = '-';

  // Generate unique customer ID (with company prefix if configured)
  const company = await prisma.company.findFirst({ select: { customerIdPrefix: true } });
  const prefix = (company as any)?.customerIdPrefix?.trim() || '';
  let customerId = '';
  let isUnique = false;
  while (!isUnique) {
    customerId = prefix + Math.floor(10000000 + Math.random() * 90000000).toString();
    const existing = await prisma.pppoeUser.findUnique({ where: { customerId } });
    if (!existing) isUnique = true;
  }

  // Resolve username: auto-generate for static/MAC-only customers
  let username = data.username || '';
  if (noPppoeAccount || !username) {
    // Generate a placeholder username: STATIC-{customerId} or STATIC-{random}
    username = 'STATIC-' + customerId;
  }
  if (!resolvedName) resolvedName = username;

  const existingUser = await prisma.pppoeUser.findUnique({ where: { username } });
  if (existingUser) {
    throw Object.assign(new Error(`Username "${username}" already exists`), { code: 'DUPLICATE_USERNAME' });
  }

  const profile = await prisma.pppoeProfile.findUnique({ where: { id: profileId } });
  if (!profile) throw Object.assign(new Error('Profile not found'), { code: 'NOT_FOUND' });

  // The expiry and the first invoice come from one quote, so what is billed and how long the service
  // runs always match (see first-period-quote.ts). Without a first invoice nothing is prorated.
  const now = new Date();
  // Only a customer who is created with an account and no approval step gets a first invoice below.
  // Without one nothing is prorated, or the expiry would be cut short for a bill that never comes.
  const invoiceFollows = !noPppoeAccount && !!password && !pendingApproval;
  const firstInvoice = (invoiceFollows ? ((data as { firstInvoice?: string }).firstInvoice ?? 'none') : 'none') as 'none' | 'prorate' | 'full';
  const quoteType: 'POSTPAID' | 'PREPAID' = subscriptionType === 'PREPAID' ? 'PREPAID' : 'POSTPAID';
  // Stored below with the same limit, so the first period ends on the day the cron will bill.
  const storedBillingDay = billingDay ? Math.min(Math.max(parseInt(String(billingDay)), 1), 28) : 1;
  const userDiscount = typeof data.discount === 'number' ? data.discount : (parseInt(String(data.discount)) || 0);
  // A prepaid expiry typed in by hand is kept, and then the first invoice is one whole package.
  const handPickedPrepaidExpiry = quoteType === 'PREPAID' && !!expiredAt;
  // The installation fee is billed with a first invoice, and for postpaid also on its own (the service
  // starts next month). A prepaid customer without a first invoice has nothing to carry it.
  const feeBilled = invoiceFollows && (firstInvoice !== 'none' || quoteType === 'POSTPAID');
  // A postpaid customer is prorated unless the form says otherwise ('full'). Nothing is billed at
  // sign-up for it, so this applies with or without a first invoice or a PPPoE account.
  const postpaidProrate = quoteType === 'POSTPAID' && !pendingApproval
    && (data as { firstInvoice?: string }).firstInvoice !== 'full';
  const quoteFrom = (activation: Date, prorate: boolean) => quoteSignup({
    subscriptionType: quoteType,
    prorate,
    activation,
    billingDay: storedBillingDay,
    price: profile.price,
    discount: userDiscount,
    validity: profile,
    ppnRate: profile.ppnActive ? Number(profile.ppnRate) : null,
    installationFee: feeBilled ? Math.max(0, Math.round(Number(data.installationFee) || 0)) : 0,
    // Postpaid: the first invoice is the installation fee only; service is billed from next month.
    deferService: true,
  });
  // A past registration date bills from that day while the service then still runs (see quoteSignup).
  const registeredOn = registeredAt ? new Date(`${String(registeredAt).slice(0, 10)}T12:00:00+07:00`) : null;
  const prorateAsked = postpaidProrate || (firstInvoice === 'prorate' && !handPickedPrepaidExpiry);
  const startsOn = (firstInvoice !== 'none' || postpaidProrate) && registeredOn && !Number.isNaN(registeredOn.getTime()) ? registeredOn : now;
  let firstPeriod = quoteFrom(startsOn, prorateAsked);
  // A registration date too old to bill from is an existing customer being entered: no proration.
  const enteredLate = postpaidProrate && startsOn !== now
    && formatYMD(firstPeriod.activationDate) !== formatYMD(companyDate(startsOn));
  if (enteredLate) firstPeriod = quoteFrom(startsOn, false);
  const finalExpiredAt: Date = handPickedPrepaidExpiry ? new Date(expiredAt as string) : firstPeriod.expiredAt;
  // Postpaid with no installation fee has nothing to bill yet: the cron raises the first service bill.
  const initialInvoiceFollows = feeBilled && firstPeriod.totalAmount > 0;

  // Verify router
  if (routerId) {
    const router = await prisma.router.findUnique({ where: { id: routerId } });
    if (!router) throw Object.assign(new Error('Router not found'), { code: 'NOT_FOUND' });
  }

  // Check duplicate NIK (idCardNumber) â€” warning only, not blocking
  if (idCardNumber) {
    const existingNik = await prisma.pppoeUser.findFirst({
      where: { idCardNumber },
      select: { username: true, name: true },
    });
    if (existingNik) {
      console.log(`[PSB] NIK "${idCardNumber}" sudah terdaftar atas nama: ${existingNik.name} (${existingNik.username}) â€” warning only`);
    }
  }

  // Check duplicate phone â€” warning only, not blocking
  if (resolvedPhone && resolvedPhone !== '-') {
    const existingPhone = await prisma.pppoeUser.findFirst({
      where: { phone: resolvedPhone },
      select: { username: true, name: true },
    });
    if (existingPhone) {
      console.log(`[PSB] No HP "${resolvedPhone}" sudah terdaftar atas nama: ${existingPhone.name} (${existingPhone.username}) â€” warning only`);
    }
  }

  const user = await prisma.pppoeUser.create({
    data: {
      ...(quoteType === 'POSTPAID' && firstPeriod.prorated && { firstBillFrom: endOfCompanyDay(firstPeriod.activationDate) }),
      id: crypto.randomUUID(),
      username,
      customerId,
      password,
      profileId,
      routerId: routerId || null,
      areaId: areaId || null,
      name: resolvedName,
      phone: resolvedPhone,
      email: email || null,
      address: address || null,
      latitude: latitude ? parseFloat(String(latitude)) : null,
      longitude: longitude ? parseFloat(String(longitude)) : null,
      ipAddress: ipAddress || null,
      macAddress: cleanMac(macAddress),
      comment: comment || null,
      expiredAt: finalExpiredAt,
      status: pendingApproval ? 'pending_approval' : 'active',
      subscriptionType: subscriptionType || 'POSTPAID',
      billingDay: storedBillingDay,
      postpaidIsolirMode: isIsolirMode(postpaidIsolirMode) ? postpaidIsolirMode : await defaultPostpaidIsolirMode(),
      idCardNumber: idCardNumber || null,
      idCardPhoto: idCardPhoto || null,
      installationPhotos: installationPhotos ?? null,
      followRoad: !!followRoad,
      referralCode: await generateUniqueReferralCode(),
      ...((data as any).autoIsolationEnabled !== undefined && { autoIsolationEnabled: !!(data as any).autoIsolationEnabled }),
      ...(registeredAt ? { createdAt: new Date(registeredAt) } : {}),
      ...(pppoeCustomerId ? { pppoeCustomerId } : {}),
      // PSB wizard fields
      ...(odp ? { odp } : {}),
      ...(discount !== undefined ? { discount: parseInt(String(discount)) || 0 } : {}),
      ...(discountNote ? { discountNote } : {}),
      ...(installDate ? { installDate: new Date(installDate) } : {}),
      ...(connectionType ? { connectionType: connectionType as any } : {}),
      ...(registeredByTechnicianId ? { registeredByTechnicianId } : {}),
      installerId: installerId || null,
      // Approval workflow
      ...(pendingApproval ? { approvalStatus: 'pending' } : {}),
    } as never,
  });

  // Resolve area name for notifications (before transaction)
  let areaName: string | undefined;
  if (areaId) {
    const area = await prisma.pppoeArea.findUnique({ where: { id: areaId }, select: { name: true } });
    areaName = area?.name;
  }

  // â”€â”€â”€ ATOMIC: DB create + RADIUS sync + invoice in single transaction â”€â”€â”€â”€â”€â”€
  // External side effects (MikroTik, WhatsApp, Email) are enqueued to the
  // external_task outbox table within the same transaction, ensuring they
  // are only created if the DB operation succeeds.
  let radiusSynced = false;

  if (!noPppoeAccount && password && !pendingApproval) {
    try {
      const nasIdentifier = routerId || null;

      await prisma.$transaction(async (tx) => {
        // RADIUS sync (DB-level â€” atomic with user creation)
        await tx.radcheck.deleteMany({ where: { username, nas_identifier: nasIdentifier } });
        await tx.radusergroup.deleteMany({ where: { username, nas_identifier: nasIdentifier } });
        await tx.radreply.deleteMany({ where: { username, nas_identifier: nasIdentifier } });

        await tx.radcheck.create({
          data: { username, attribute: 'Cleartext-Password', op: ':=', value: password, nas_identifier: nasIdentifier },
        });

        await tx.radusergroup.create({
          data: { username, groupname: profile.groupName, priority: 0, nas_identifier: nasIdentifier },
        });

        if (ipAddress) {
          await tx.radreply.create({
            data: { username, attribute: 'Framed-IP-Address', op: ':=', value: ipAddress, nas_identifier: nasIdentifier },
          });
        }

        await tx.pppoeUser.update({
          where: { id: user.id },
          data: { syncedToRadius: true, lastSyncAt: new Date() },
        });

        // â”€â”€â”€ Enqueue external tasks (same transaction) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        const { enqueueTask } = await import('./external-task.service');

        // MikroTik sync — based on connectionType
        if (routerId) {
          const router = await tx.router.findUnique({
            where: { id: routerId },
            select: { authMode: true },
          });
          const { shouldCreate, disabled } = shouldCreatePppSecret(router?.authMode);
          const mtProfile = await getMikrotikProfileName(profileId);
          const effectiveConnType = connectionType || 'PPPOE';

          if (effectiveConnType === 'PPPOE' && shouldCreate) {
            // PPPoE: create PPP secret
            await enqueueTask(tx, 'pppoe_user', user.id, 'sync_mikrotik_create', {
              routerId,
              username,
              password,
              profile: mtProfile || undefined,
              disabled,
              comment: `Salfanet-${user.id.slice(0, 8)}`,
            });
          } else if (effectiveConnType === 'STATIC_IP') {
            // Static IP: create ARP entry on MikroTik
            await enqueueTask(tx, 'pppoe_user', user.id, 'sync_mikrotik_arp_create', {
              routerId,
              ipAddress: ipAddress || '',
              macAddress: macAddress || '',
              comment: `Salfanet-${user.id.slice(0, 8)}`,
            });
          } else if (effectiveConnType === 'HOTSPOT') {
            // Hotspot: create hotspot user on MikroTik
            await enqueueTask(tx, 'pppoe_user', user.id, 'sync_mikrotik_hotspot_create', {
              routerId,
              username,
              password,
              profile: mtProfile || undefined,
              ipAddress: ipAddress || '',
              disabled,
              comment: `Salfanet-${user.id.slice(0, 8)}`,
            });
          }
        }

        // FreeRADIUS reload
        await enqueueTask(tx, 'pppoe_user', user.id, 'reload_radius', {});

        // First invoice (if requested), inside the transaction
        if (initialInvoiceFollows) {
          const invoiceId = crypto.randomUUID();
          const invoiceNumber = generateInvoiceNumber();
          const company = await tx.company.findFirst({ select: { baseUrl: true } });
          const baseUrl = company?.baseUrl || 'http://localhost:3000';
          const paymentToken = randomBytes(32).toString('hex');
          const paymentLink = `${baseUrl}/pay/${paymentToken}`;
          await tx.invoice.create({
            data: {
              id: invoiceId,
              invoiceNumber,
              userId: user.id,
              amount: firstPeriod.totalAmount,
              baseAmount: firstPeriod.baseAmount,
              ...(firstPeriod.taxRate !== null && { taxRate: firstPeriod.taxRate }),
              // Installation-only invoice (postpaid): due in a week, like an approved registration.
              dueDate: firstPeriod.serviceDeferred ? new Date(now.getTime() + 7 * 86_400_000) : finalExpiredAt,
              status: 'PENDING',
              invoiceType: firstPeriod.serviceDeferred ? 'INSTALLATION' : 'MONTHLY',
              customerName: resolvedName,
              customerPhone: resolvedPhone,
              customerUsername: username,
              paymentToken,
              paymentLink,
              createdAt: new Date(),
              ...(firstPeriod.serviceDeferred && { notes: 'Biaya instalasi. Tagihan layanan pertama dibuat otomatis bulan depan.' }),
              ...(firstPeriod.prorated && !firstPeriod.serviceDeferred && {
                notes: `Prorata ${formatYMD(firstPeriod.activationDate)} s/d ${formatYMD(firstPeriod.periodEndDate)}: ${firstPeriod.days} dari ${firstPeriod.cycleDays} hari${firstPeriod.bundledNextCycle ? ', ditambah 1 siklus penuh' : ''}`,
              }),
            },
          });
        }

        // The customer hears from us once the service is on. With a first invoice (for the admin only)
        // that is when it is paid; without one the account is on now.
        // WhatsApp notification
        if (!initialInvoiceFollows) await enqueueTask(tx, 'pppoe_user', user.id, 'send_wa', {
          template: 'admin_create_user',
          data: {
            customerName: resolvedName,
            customerPhone: resolvedPhone,
            customerId: user.customerId || undefined,
            username,
            password,
            profileName: profile.name,
            area: areaName,
            expiredAt: finalExpiredAt,
          },
          idempotencyKey: `create_user_${user.id}`,
        });

        // Email notification
        if (email && !initialInvoiceFollows) {
          await enqueueTask(tx, 'pppoe_user', user.id, 'send_email', {
            template: 'admin_create_user',
            data: {
              email,
              customerName: resolvedName,
              username,
              password,
              profileName: profile.name,
              area: areaName,
            },
            idempotencyKey: `create_user_email_${user.id}`,
          });
        }
      });

      radiusSynced = true;
    } catch (syncError) {
      console.error('RADIUS sync / external task enqueue error:', syncError);
    }
  } else if (noPppoeAccount && ipAddress && !pendingApproval) {
    try {
      const nasIdentifier = routerId || null;
      await prisma.radreply.create({
        data: { username, attribute: 'Framed-IP-Address', op: ':=', value: ipAddress, nas_identifier: nasIdentifier },
      });
      await prisma.radusergroup.create({
        data: { username, groupname: profile.groupName, priority: 0, nas_identifier: nasIdentifier },
      });
    } catch (syncError) {
      console.error('Static IP sync error:', syncError);
    }
  }

  // Activity log
  try {
    await logActivity({
      userId: (session?.user as never as { id: string })?.id,
      username: (session?.user as never as { username: string })?.username || 'Admin',
      userRole: (session?.user as never as { role: string })?.role,
      action: 'CREATE_PPPOE_USER',
      description: `Created PPPoE user: ${username}`,
      module: 'pppoe',
      status: 'success',
      request,
      metadata: { username, profileId, profileName: profile.name, routerId },
    });
  } catch (logError) {
    console.error('Activity log error:', logError);
  }

  // Invalidate profiles cache (user count changed)
  try { await invalidateKey(CACHE_KEYS.profiles); } catch {}

  await notifyRegisteringTechnician(user, { approved: true });

  return { user: { ...user, syncedToRadius: radiusSynced }, radiusSynced };
}

// ─── Approve pending technician registration ────────────────────────────────

/** Tells the technician who registered a customer how the admin decided. Best-effort. */
async function notifyRegisteringTechnician(
  user: { registeredByTechnicianId: string | null; username: string; name: string | null },
  decision: { approved: true } | { approved: false; reason: string },
) {
  if (!user.registeredByTechnicianId) return;
  try {
    const { sendWebPushToTechnician, sendWebPushToAdmin } = await import('@/server/services/push-notification.service');
    const payload = {
      title: decision.approved ? 'Pendaftaran Disetujui' : 'Pendaftaran Ditolak',
      body: decision.approved
        ? `Pelanggan ${user.name || user.username} (${user.username}) sudah disetujui admin.`
        : `Pelanggan ${user.name || user.username} (${user.username}) ditolak: ${decision.reason}`,
      url: '/technician',
      tag: decision.approved ? 'technician_registration_approved' : 'technician_registration_rejected',
    };
    await sendWebPushToTechnician(user.registeredByTechnicianId, payload);

    // A technician who signs in with an admin account (role TECHNICIAN) is
    // credited through a linked technicians row, but subscribes to push as an
    // admin — so the row above has no subscription. Find the account by the
    // same link (placeholder phone `admin:<id>`, else the shared phone number).
    const tech = await prisma.technician.findUnique({ where: { id: user.registeredByTechnicianId }, select: { phoneNumber: true } });
    if (tech?.phoneNumber) {
      const adminId = tech.phoneNumber.startsWith('admin:')
        ? tech.phoneNumber.slice('admin:'.length)
        : (await prisma.adminUser.findFirst({ where: { role: 'TECHNICIAN', isActive: true, phone: tech.phoneNumber }, select: { id: true } }))?.id;
      if (adminId) await sendWebPushToAdmin(adminId, payload);
    }
  } catch { /* best-effort */ }
}

export async function approvePppoeUser(
  userId: string,
  adminId: string,
  adminName: string,
  request: NextRequest,
) {
  const user = await prisma.pppoeUser.findUnique({
    where: { id: userId },
    include: { profile: true, router: true },
  });
  if (!user) throw Object.assign(new Error('User not found'), { code: 'NOT_FOUND' });
  if (user.approvalStatus !== 'pending') {
    throw Object.assign(new Error('User is not pending approval'), { code: 'INVALID_STATE' });
  }

  // A technician's sign-up is not billed until it is approved, so service counts from now. POSTPAID
  // is prorated like the other sign-up paths: the expiry here, the amount on the first monthly bill.
  const approvedAt = new Date();
  const firstPeriod = user.subscriptionType === 'POSTPAID' && user.profile
    ? quoteSignup({
      subscriptionType: 'POSTPAID',
      prorate: true,
      activation: approvedAt,
      billingDay: user.billingDay,
      price: user.profile.price,
      validity: user.profile,
    })
    : null;
  if (firstPeriod) user.expiredAt = firstPeriod.expiredAt;

  await prisma.pppoeUser.update({
    where: { id: userId },
    data: {
      status: 'active',
      approvalStatus: 'approved',
      approvedBy: adminId,
      approvedAt,
      ...(firstPeriod && { firstBillFrom: approvedAt, expiredAt: firstPeriod.expiredAt }),
    },
  });

  // Now do RADIUS + MikroTik sync (same as createPppoeUser but post-approval)
  let radiusSynced = false;
  if (user.password) {
    try {
      const nasIdentifier = user.routerId || null;
      const profile = user.profile;
      if (!profile) throw new Error('Profile not found for user');

      await prisma.$transaction(async (tx) => {
        // RADIUS sync
        await tx.radcheck.deleteMany({ where: { username: user.username, nas_identifier: nasIdentifier } });
        await tx.radusergroup.deleteMany({ where: { username: user.username, nas_identifier: nasIdentifier } });
        await tx.radreply.deleteMany({ where: { username: user.username, nas_identifier: nasIdentifier } });

        await tx.radcheck.create({
          data: { username: user.username, attribute: 'Cleartext-Password', op: ':=', value: user.password, nas_identifier: nasIdentifier },
        });

        await tx.radusergroup.create({
          data: { username: user.username, groupname: profile.groupName, priority: 0, nas_identifier: nasIdentifier },
        });

        if (user.ipAddress) {
          await tx.radreply.create({
            data: { username: user.username, attribute: 'Framed-IP-Address', op: ':=', value: user.ipAddress, nas_identifier: nasIdentifier },
          });
        }

        await tx.pppoeUser.update({
          where: { id: userId },
          data: { syncedToRadius: true, lastSyncAt: new Date() },
        });

        // Enqueue external tasks
        const { enqueueTask } = await import('./external-task.service');

        // MikroTik sync
        if (user.routerId) {
          const router = await tx.router.findUnique({ where: { id: user.routerId }, select: { authMode: true } });
          const { shouldCreate, disabled } = shouldCreatePppSecret(router?.authMode);
          const mtProfile = await getMikrotikProfileName(profile.id);
          const effectiveConnType = user.connectionType || 'PPPOE';

          if (effectiveConnType === 'PPPOE' && shouldCreate) {
            await enqueueTask(tx, 'pppoe_user', user.id, 'sync_mikrotik_create', {
              routerId: user.routerId,
              username: user.username,
              password: user.password,
              profile: mtProfile || undefined,
              disabled,
              comment: `Salfanet-${user.id.slice(0, 8)}`,
            });
          } else if (effectiveConnType === 'STATIC_IP') {
            await enqueueTask(tx, 'pppoe_user', user.id, 'sync_mikrotik_arp_create', {
              routerId: user.routerId,
              ipAddress: user.ipAddress || '',
              macAddress: user.macAddress || '',
              comment: `Salfanet-${user.id.slice(0, 8)}`,
            });
          } else if (effectiveConnType === 'HOTSPOT') {
            await enqueueTask(tx, 'pppoe_user', user.id, 'sync_mikrotik_hotspot_create', {
              routerId: user.routerId,
              username: user.username,
              password: user.password,
              profile: mtProfile || undefined,
              ipAddress: user.ipAddress || '',
              disabled,
              comment: `Salfanet-${user.id.slice(0, 8)}`,
            });
          }
        }

        // FreeRADIUS reload
        await enqueueTask(tx, 'pppoe_user', user.id, 'reload_radius', {});

        // WhatsApp notification
        await enqueueTask(tx, 'pppoe_user', user.id, 'send_wa', {
          template: 'admin_create_user',
          data: {
            customerName: user.name,
            customerPhone: user.phone,
            customerId: user.customerId || undefined,
            username: user.username,
            password: user.password,
            profileName: profile.name,
            area: undefined,
            expiredAt: user.expiredAt,
          },
          idempotencyKey: `approve_user_${user.id}`,
        });

        // Email notification
        if (user.email) {
          await enqueueTask(tx, 'pppoe_user', user.id, 'send_email', {
            template: 'admin_create_user',
            data: {
              email: user.email,
              customerName: user.name,
              username: user.username,
              password: user.password,
              profileName: profile.name,
              area: undefined,
            },
            idempotencyKey: `approve_user_email_${user.id}`,
          });
        }
      });

      radiusSynced = true;
    } catch (syncError) {
      console.error('[Approve] RADIUS sync error:', syncError);
    }
  }

  // Activity log
  try {
    await logActivity({
      userId: adminId,
      username: adminName,
      action: 'APPROVE_PPPOE_USER',
      description: `Approved technician registration: ${user.username}`,
      module: 'pppoe',
      status: 'success',
      request,
      metadata: { userId, username: user.username },
    });
  } catch {}

  try { await invalidateKey(CACHE_KEYS.profiles); } catch {}

  return { user: { ...user, syncedToRadius: radiusSynced }, radiusSynced };
}

// ─── Reject pending technician registration ─────────────────────────────────

export async function rejectPppoeUser(
  userId: string,
  adminId: string,
  adminName: string,
  reason: string,
  request: NextRequest,
) {
  const user = await prisma.pppoeUser.findUnique({ where: { id: userId } });
  if (!user) throw Object.assign(new Error('User not found'), { code: 'NOT_FOUND' });
  if (user.approvalStatus !== 'pending') {
    throw Object.assign(new Error('User is not pending approval'), { code: 'INVALID_STATE' });
  }

  await prisma.pppoeUser.update({
    where: { id: userId },
    data: {
      status: 'rejected',
      approvalStatus: 'rejected',
      approvedBy: adminId,
      approvedAt: new Date(),
      comment: reason ? `${user.comment || ''}\n[Rejected: ${reason}]`.trim() : user.comment,
    },
  });

  try {
    await logActivity({
      userId: adminId,
      username: adminName,
      action: 'REJECT_PPPOE_USER',
      description: `Rejected technician registration: ${user.username} — ${reason}`,
      module: 'pppoe',
      status: 'success',
      request,
      metadata: { userId, username: user.username, reason },
    });
  } catch {}

  await notifyRegisteringTechnician(user, { approved: false, reason });

  return { user };
}

// â”€â”€â”€ Update â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function updatePppoeUser(
  data: UpdatePppoeUserInput,
  session: Session | null,
  request: NextRequest
) {
  const { id } = data;

  const currentUser = await prisma.pppoeUser.findUnique({
    where: { id },
    include: { profile: true },
  });
  if (!currentUser) throw Object.assign(new Error('User not found'), { code: 'NOT_FOUND' });

  // Duplicate username check
  if (data.username && data.username !== currentUser.username) {
    const existing = await prisma.pppoeUser.findUnique({ where: { username: data.username } });
    if (existing) throw Object.assign(new Error(`Username "${data.username}" already exists`), { code: 'DUPLICATE_USERNAME' });
  }

  // Resolve new profile
  let newProfile = currentUser.profile;
  if (data.profileId && data.profileId !== currentUser.profileId) {
    const profile = await prisma.pppoeProfile.findUnique({ where: { id: data.profileId } });
    if (!profile) throw Object.assign(new Error('Profile not found'), { code: 'NOT_FOUND' });
    newProfile = profile;
  }

  // Validate installer if changed (keeping a since-deactivated one is allowed)
  if (data.installerId !== undefined) {
    const installerError = await validateInstallerId(data.installerId, currentUser.installerId);
    if (installerError) throw Object.assign(new Error(installerError), { code: 'VALIDATION' });
  }

  if (data.routerId) {
    const router = await prisma.router.findUnique({ where: { id: data.routerId } });
    if (!router) throw Object.assign(new Error('Router not found'), { code: 'NOT_FOUND' });
  }

  // On DUE_DATE the isolir date is always the next billing day, so saving also
  // corrects a date that drifted and a manual entry cannot take it off schedule.
  const dueDateIsolir = isolirDateAfterPayment(
    {
      subscriptionType: data.subscriptionType || currentUser.subscriptionType,
      postpaidIsolirMode: isIsolirMode(data.postpaidIsolirMode) ? data.postpaidIsolirMode : currentUser.postpaidIsolirMode,
      billingDay: data.billingDay !== undefined ? Math.min(Math.max(parseInt(String(data.billingDay)), 1), 28) : currentUser.billingDay,
    },
    null,
    new Date(),
  );

  // Apply update
  const user = await prisma.pppoeUser.update({
    where: { id },
    data: {
      ...(data.username && { username: data.username }),
      ...(data.password && { password: data.password }),
      ...(data.profileId && { profileId: data.profileId }),
      ...(data.routerId !== undefined && { routerId: data.routerId || null }),
      ...(data.areaId !== undefined && { areaId: data.areaId || null }),
      ...(data.installerId !== undefined && { installerId: data.installerId || null }),
      ...(data.name && { name: data.name }),
      ...(data.phone && { phone: data.phone }),
      ...(data.email !== undefined && { email: data.email }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.latitude !== undefined && { latitude: data.latitude ? parseFloat(String(data.latitude)) : null }),
      ...(data.longitude !== undefined && { longitude: data.longitude ? parseFloat(String(data.longitude)) : null }),
      ...(data.ipAddress !== undefined && { ipAddress: data.ipAddress }),
      ...(data.macAddress !== undefined && { macAddress: cleanMac(data.macAddress) }),
      ...(data.comment !== undefined && { comment: data.comment }),
      ...(data.status && { status: data.status }),
      ...(data.subscriptionType && { subscriptionType: data.subscriptionType }),
      ...(data.billingDay !== undefined && { billingDay: Math.min(Math.max(parseInt(String(data.billingDay)), 1), 28) }),
      ...((data.postpaidIsolirMode === 'DUE_DATE' || data.postpaidIsolirMode === 'PAYMENT_DATE') && { postpaidIsolirMode: data.postpaidIsolirMode }),
      // expiredAt: if explicitly provided, save it directly with correct timezone handling.
      // Date-only string (YYYY-MM-DD) ? end of day WIB (23:59:59 WIB = 16:59:59 UTC).
      // No longer auto-recalculate expiredAt from billingDay on every edit ï¿½
      // that was the bug causing expiredAt to silently reset to "next month" on any save.
      ...(data.expiredAt && (() => {
        const expStr = String(data.expiredAt);
        if (/^\d{4}-\d{2}-\d{2}$/.test(expStr)) {
          const [y, m, d] = expStr.split('-').map(Number);
          return { expiredAt: new Date(Date.UTC(y, m - 1, d, 16, 59, 59, 999)) };
        }
        return { expiredAt: new Date(expStr) };
      })()),
      ...(dueDateIsolir && { expiredAt: dueDateIsolir }),
      ...(data.autoRenewal !== undefined && { autoRenewal: data.autoRenewal }),
      ...(data.autoIsolationEnabled !== undefined && { autoIsolationEnabled: data.autoIsolationEnabled }),
      ...(data.idCardNumber !== undefined && { idCardNumber: data.idCardNumber }),
      ...(data.idCardPhoto !== undefined && { idCardPhoto: data.idCardPhoto }),
      ...(data.installationPhotos !== undefined && { installationPhotos: data.installationPhotos }),
      ...(data.followRoad !== undefined && { followRoad: !!data.followRoad }),
      ...(data.registeredAt && { createdAt: new Date(data.registeredAt) }),
      ...(data.discount !== undefined && { discount: parseInt(String(data.discount)) || 0 }),
      ...(data.discountNote !== undefined && { discountNote: data.discountNote || null }),
      ...(data.connectionType && { connectionType: data.connectionType as any }),
    } as never,
  });

  // Detect connectionType change
  const connectionTypeChanged = data.connectionType && data.connectionType !== currentUser.connectionType;
  const oldConnectionType = currentUser.connectionType;
  const newConnectionType = data.connectionType || currentUser.connectionType;

  // RADIUS re-sync if critical fields changed (including status change)
  // Also trigger on connectionType change: PPPOE needs radcheck/radusergroup, non-PPPOE needs them removed
  // Also trigger on forceSyncMikrotik: user explicitly requested PPP secret sync from edit page
  if (data.username || data.password || data.profileId || data.ipAddress !== undefined || data.routerId !== undefined || (data.status && data.status !== currentUser.status) || connectionTypeChanged || data.forceSyncMikrotik) {
    try {
      const oldUsername = currentUser.username;
      const newUsername = data.username || currentUser.username;
      const finalRouterId = data.routerId !== undefined ? data.routerId : currentUser.routerId;
      const nasIdentifier = finalRouterId || null;
      const oldNasIdentifier = currentUser.routerId || null;
      const effectiveStatus = data.status || currentUser.status;

      // ATOMIC: RADIUS sync + DB update in single transaction
      // External side effects (MikroTik, CoA, reload) are enqueued to outbox.
      await prisma.$transaction(async (tx) => {
        const nasIdentifiersToClean = [oldNasIdentifier, nasIdentifier];
        await tx.radcheck.deleteMany({
          where: {
            username: oldUsername,
            OR: [
              { nas_identifier: { in: nasIdentifiersToClean.filter((n): n is string => n !== null) } },
              { nas_identifier: null },
            ],
          },
        });
        await tx.radreply.deleteMany({
          where: {
            username: oldUsername,
            OR: [
              { nas_identifier: { in: nasIdentifiersToClean.filter((n): n is string => n !== null) } },
              { nas_identifier: null },
            ],
          },
        });
        await tx.radusergroup.deleteMany({
          where: {
            username: oldUsername,
            OR: [
              { nas_identifier: { in: nasIdentifiersToClean.filter((n): n is string => n !== null) } },
              { nas_identifier: null },
            ],
          },
        });

        if (oldUsername !== newUsername) {
          await tx.$executeRaw`UPDATE radacct SET username = ${newUsername} WHERE username = ${oldUsername}`;
          await tx.$executeRaw`UPDATE radpostauth SET username = ${newUsername} WHERE username = ${oldUsername}`;
        }

        if (effectiveStatus === 'blocked' || effectiveStatus === 'stop') {
          // Tables already cleared - do NOT re-add entries
        } else if (newConnectionType !== 'PPPOE') {
          // Non-PPPoE (STATIC_IP / HOTSPOT): no Cleartext-Password needed in RADIUS
          // For STATIC_IP: only add Framed-IP-Address in radreply (for RADIUS-assigned IP)
          if (newConnectionType === 'STATIC_IP') {
            const finalIp = data.ipAddress !== undefined ? data.ipAddress : currentUser.ipAddress;
            if (finalIp) {
              await tx.radreply.create({
                data: { username: newUsername, attribute: 'Framed-IP-Address', op: ':=', value: finalIp, nas_identifier: nasIdentifier },
              });
            }
          }
          // HOTSPOT: RADIUS auth handled differently (Hotspot User Manager or MikroTik local)
          // No radcheck/radusergroup entries needed here
        } else if (effectiveStatus === 'isolated') {
          await tx.radcheck.create({
            data: { username: newUsername, attribute: 'Cleartext-Password', op: ':=', value: data.password || currentUser.password, nas_identifier: nasIdentifier },
          });
          await tx.radusergroup.create({
            data: { username: newUsername, groupname: 'isolir', priority: 1, nas_identifier: nasIdentifier },
          });
        } else {
          await tx.radcheck.create({
            data: { username: newUsername, attribute: 'Cleartext-Password', op: ':=', value: data.password || currentUser.password, nas_identifier: nasIdentifier },
          });
          await tx.radusergroup.create({
            data: { username: newUsername, groupname: newProfile?.groupName || 'isolir', priority: 0, nas_identifier: nasIdentifier },
          });
          const finalIp = data.ipAddress !== undefined ? data.ipAddress : currentUser.ipAddress;
          if (finalIp) {
            await tx.radreply.create({
              data: { username: newUsername, attribute: 'Framed-IP-Address', op: ':=', value: finalIp, nas_identifier: nasIdentifier },
            });
          }
        }

        await tx.pppoeUser.update({
          where: { id },
          data: { syncedToRadius: true, lastSyncAt: new Date() },
        });

        // Enqueue external tasks (same transaction)
        const { enqueueTask } = await import('./external-task.service');

        // FreeRADIUS reload
        await enqueueTask(tx, 'pppoe_user', id, 'reload_radius', {});

        // CoA disconnect for credential change
        if ((data.username && data.username !== currentUser.username) || data.password) {
          await enqueueTask(tx, 'pppoe_user', id, 'coa_disconnect', { username: oldUsername });
        }

        // CoA disconnect for status change (block/isolate)
        if (data.status && data.status !== currentUser.status && ['blocked', 'stop', 'isolated'].includes(data.status)) {
          await enqueueTask(tx, 'pppoe_user', id, 'coa_disconnect', { username: newUsername });
        }

        // CoA disconnect for connectionType change — kick old session so user re-auth with new connection type
        if (connectionTypeChanged) {
          await enqueueTask(tx, 'pppoe_user', id + '_ct_coa', 'coa_disconnect', { username: oldUsername });
        }

        // MikroTik sync — handle connectionType transitions
        if (finalRouterId) {
          const router = await tx.router.findUnique({
            where: { id: finalRouterId },
            select: { authMode: true },
          });
          const { shouldCreate, disabled } = shouldCreatePppSecret(router?.authMode);
          const mtProfileRaw = newProfile ? await getMikrotikProfileName(newProfile.id) : null;
          const usernameChanged = oldUsername && oldUsername !== newUsername;
          // Isolated users: keep enabled but use 'isolir' profile (user can still login
          //   to get isolir profile with rate-limit). Stop/blocked: disable secret entirely.
          const mtDisabled = effectiveStatus === 'blocked' || effectiveStatus === 'stop' ? true : disabled;
          const mtProfile = effectiveStatus === 'isolated' ? 'isolir' : (mtProfileRaw || undefined);
          const finalIp = data.ipAddress !== undefined ? data.ipAddress : currentUser.ipAddress;
          const finalMac = cleanMac(data.macAddress !== undefined ? data.macAddress : currentUser.macAddress);

          if (connectionTypeChanged) {
            // Connection type transition — clean up old type's MikroTik entries, create new type's entries

            // 1. Remove old connection type's entries from MikroTik
            if (oldConnectionType === 'PPPOE') {
              // Was PPPoE: delete PPP secret
              await enqueueTask(tx, 'pppoe_user', id + '_old_secret', 'sync_mikrotik_delete', {
                routerId: finalRouterId, username: oldUsername,
              });
            } else if (oldConnectionType === 'STATIC_IP') {
              // Was Static IP: delete ARP entry
              await enqueueTask(tx, 'pppoe_user', id + '_old_arp', 'sync_mikrotik_arp_delete', {
                routerId: finalRouterId, ipAddress: currentUser.ipAddress || '', macAddress: currentUser.macAddress || '',
              });
            } else if (oldConnectionType === 'HOTSPOT') {
              // Was Hotspot: delete hotspot user
              await enqueueTask(tx, 'pppoe_user', id + '_old_hotspot', 'sync_mikrotik_hotspot_delete', {
                routerId: finalRouterId, username: oldUsername,
              });
            }

            // 2. Create new connection type's entries in MikroTik
            if (newConnectionType === 'PPPOE' && shouldCreate) {
              await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_create', {
                routerId: finalRouterId, username: newUsername,
                password: data.password || currentUser.password,
                profile: mtProfile || undefined, disabled: mtDisabled,
                comment: 'Salfanet-' + id.slice(0, 8),
              });
            } else if (newConnectionType === 'STATIC_IP') {
              await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_arp_create', {
                routerId: finalRouterId, ipAddress: finalIp || '', macAddress: finalMac || '',
                comment: 'Salfanet-' + id.slice(0, 8),
              });
            } else if (newConnectionType === 'HOTSPOT') {
              await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_hotspot_create', {
                routerId: finalRouterId, username: newUsername,
                password: data.password || currentUser.password,
                profile: mtProfile || undefined, ipAddress: finalIp || '',
                disabled: mtDisabled,
                comment: 'Salfanet-' + id.slice(0, 8),
              });
            }
          } else if (newConnectionType === 'PPPOE' && shouldCreate) {
            // No connectionType change — normal PPPoE PPP secret sync
            // Always use sync_mikrotik_create (idempotent upsert) — works even if secret was never created
            if (usernameChanged) {
              await enqueueTask(tx, 'pppoe_user', id + '_old', 'sync_mikrotik_delete', {
                routerId: finalRouterId, username: oldUsername,
              });
              await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_create', {
                routerId: finalRouterId, username: newUsername,
                password: data.password || currentUser.password,
                profile: mtProfile || undefined, disabled: mtDisabled,
                comment: 'Salfanet-' + id.slice(0, 8),
              });
            } else {
              // Use create (upsert) instead of update — handles case where secret doesn't exist yet
              await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_create', {
                routerId: finalRouterId, username: newUsername,
                password: data.password || currentUser.password,
                profile: mtProfile || undefined, disabled: mtDisabled,
                comment: 'Salfanet-' + id.slice(0, 8),
              });
            }
          } else if (newConnectionType === 'STATIC_IP' && !connectionTypeChanged) {
            // Static IP — update ARP entry if IP/MAC changed
            if (data.ipAddress !== undefined || data.macAddress !== undefined) {
              await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_arp_update', {
                routerId: finalRouterId,
                oldIpAddress: currentUser.ipAddress || '',
                newIpAddress: finalIp || '',
                macAddress: finalMac || '',
                comment: 'Salfanet-' + id.slice(0, 8),
              });
            }
          } else if (newConnectionType === 'HOTSPOT' && !connectionTypeChanged) {
            // Hotspot — update hotspot user if credentials changed
            if (data.username || data.password || data.ipAddress !== undefined) {
              await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_hotspot_update', {
                routerId: finalRouterId,
                oldUsername: oldUsername,
                newUsername: newUsername,
                password: data.password || currentUser.password,
                profile: mtProfile || undefined,
                ipAddress: finalIp || '',
                disabled: mtDisabled,
                comment: 'Salfanet-' + id.slice(0, 8),
              });
            }
          }
        }
      });
    } catch (syncError) {
      console.error('RADIUS re-sync error:', syncError);
    }
  }

  // CoA disconnect is now enqueued as external task in the transaction above

  // Activity log
  try {
    const changes: Record<string, unknown> = {};
    if (data.username !== user.username) changes.username = data.username;
    if (data.profileId !== user.profileId) changes.profileId = data.profileId;
    if (data.status !== currentUser.status) changes.status = data.status;
    if (connectionTypeChanged) changes.connectionType = { from: oldConnectionType, to: newConnectionType };

    await logActivity({
      userId: (session?.user as never as { id: string })?.id,
      username: (session?.user as never as { username: string })?.username || 'Admin',
      userRole: (session?.user as never as { role: string })?.role,
      action: 'UPDATE_PPPOE_USER',
      description: `Updated PPPoE user: ${data.username || user.username}`,
      module: 'pppoe',
      status: 'success',
      request,
      metadata: { userId: id, changes },
    });
  } catch (logError) {
    console.error('Activity log error:', logError);
  }

  // Invalidate profiles cache (user count may have changed if profileId changed)
  try { await invalidateKey(CACHE_KEYS.profiles); } catch {}

  return user;
}

// â”€â”€â”€ Delete â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function deletePppoeUser(
  id: string,
  session: Session | null,
  request: NextRequest
) {
  const user = await prisma.pppoeUser.findUnique({ where: { id } });
  if (!user) throw Object.assign(new Error('User not found'), { code: 'NOT_FOUND' });

  // â”€â”€â”€ ATOMIC: RADIUS cleanup + user delete + external task enqueue â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // All DB operations in a single transaction. External side effects
  // (MikroTik kick, MikroTik secret delete) are enqueued to the outbox.
  try {
    await prisma.$transaction(async (tx) => {
      // RADIUS DB cleanup (radcheck, radreply, radusergroup, radacct)
      await tx.radcheck.deleteMany({ where: { username: user.username } });
      await tx.radreply.deleteMany({ where: { username: user.username } });
      await tx.radusergroup.deleteMany({ where: { username: user.username } });
      // Stop any open accounting sessions and mark them terminated
      await tx.radacct.updateMany({
        where: { username: user.username, acctstoptime: null },
        data: { acctstoptime: new Date() },
      });

      await tx.pppoeUser.delete({ where: { id } });

      // â”€â”€â”€ Enqueue external tasks (same transaction) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      const { enqueueTask } = await import('./external-task.service');

      // MikroTik: kick active sessions
      await enqueueTask(tx, 'pppoe_user', id, 'coa_disconnect', {
        username: user.username,
      });

      // MikroTik: delete entry based on connectionType
      const connType = user.connectionType || 'PPPOE';
      if (user.routerId) {
        if (connType === 'PPPOE') {
          await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_delete', {
            routerId: user.routerId,
            username: user.username,
          });
        } else if (connType === 'STATIC_IP') {
          await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_arp_delete', {
            routerId: user.routerId,
            ipAddress: user.ipAddress || '',
            macAddress: user.macAddress || '',
          });
        } else if (connType === 'HOTSPOT') {
          await enqueueTask(tx, 'pppoe_user', id, 'sync_mikrotik_hotspot_delete', {
            routerId: user.routerId,
            username: user.username,
          });
        }
      } else {
        // No specific router: enqueue delete for all active routers
        const activeRouters = await tx.router.findMany({
          where: { isActive: true },
          select: { id: true },
        });
        for (const r of activeRouters) {
          // Use unique entityId per router to avoid unique constraint collision
          const op = connType === 'STATIC_IP' ? 'sync_mikrotik_arp_delete' :
                     connType === 'HOTSPOT' ? 'sync_mikrotik_hotspot_delete' :
                     'sync_mikrotik_delete';
          const payload: Record<string, unknown> = { routerId: r.id };
          if (connType === 'STATIC_IP') {
            payload.ipAddress = user.ipAddress || '';
            payload.macAddress = user.macAddress || '';
          } else {
            payload.username = user.username;
            // No router is recorded for this customer, so the delete is sent to every router.
            // Only remove a secret Salfanet made; a same-named secret someone else made stays.
            if (op === 'sync_mikrotik_delete') payload.requireCommentPrefix = 'Salfanet-';
          }
          await enqueueTask(tx, 'pppoe_user', `${id}_${r.id}`, op, payload);
        }
      }
    });
  } catch (deleteError: any) {
    console.error('[DELETE] DB transaction error:', deleteError);
    // If the transaction failed, the user is NOT deleted â€” safe to retry
    throw deleteError;
  }

  // Invalidate profiles cache (user count changed)
  try { await invalidateKey(CACHE_KEYS.profiles); } catch {}

  // Activity log
  try {
    await logActivity({
      userId: (session?.user as never as { id: string })?.id,
      username: (session?.user as never as { username: string })?.username || 'Admin',
      userRole: (session?.user as never as { role: string })?.role,
      action: 'DELETE_PPPOE_USER',
      description: `Deleted PPPoE user: ${user.username}`,
      module: 'pppoe',
      status: 'success',
      request,
      metadata: { userId: id, username: user.username },
    });
  } catch (logError) {
    console.error('Activity log error:', logError);
  }

  return { deleted: true, username: user.username };
}
