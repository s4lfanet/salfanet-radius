import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { prisma } from '@/server/db/client';
import { acsErrorMessage, setAcsParameters, type AcsParamGroup } from '@/lib/genieacs/acs-tasks';
import { getGenieACSCredentials } from '@/app/api/settings/genieacs/route';
import { fetchWifiDevice, wifiKeyGroup, wifiTarget } from '@/lib/genieacs/wifi-target';
import { classifyWlanSlots, extractTr181Wlans, isSlotActive } from '@/lib/genieacs/wlan-band';
import { TECH_JWT_SECRET } from '@/server/auth/technician-secret';
import { logActivity } from '@/server/services/activity-log.service';
import {
  safeString,
  getParameterValue,
  extractIPFromURL,
  normalizeRxPower,
  normalizeTxPower,
  getDeviceStatus,
  TR069_PARAMETER_PATHS,
} from '@/lib/genieacs/tr069-parser';

async function verifyTechnician(req: NextRequest) {
  const token = req.cookies.get('technician-token')?.value;
  if (!token) return null;
  try {
    const secret = TECH_JWT_SECRET;
    const { payload } = await jwtVerify(token, secret);
    if (payload.type === 'admin_user') {
      const adminUser = await prisma.adminUser.findUnique({
        where: { id: payload.id as string },
        select: { id: true, name: true, isActive: true, role: true },
      });
      if (!adminUser?.isActive || adminUser.role !== 'TECHNICIAN') return null;
      return { id: adminUser.id, name: adminUser.name, isAdminUser: true as const };
    }
    const tech = await prisma.technician.findUnique({
      where: { id: payload.id as string },
      select: { id: true, name: true, isActive: true },
    });
    return tech?.isActive ? { ...tech, isAdminUser: false as const } : null;
  } catch {
    return null;
  }
}

const pp = TR069_PARAMETER_PATHS;

function extractWlanConfigs(device: any) {
  const wlanBase = device?.InternetGatewayDevice?.LANDevice?.['1']?.WLANConfiguration;
  const slots = Object.entries((wlanBase ?? {}) as Record<string, any>)
    .filter(([key, wlan]) => !isNaN(parseInt(key)) && wlan && typeof wlan === 'object')
    .map(([key, wlan]) => ({ index: Number(key), wlan, enabled: isSlotActive(wlan) }));
  // ONTs on the TR-181 data model have no WLANConfiguration at all.
  if (slots.length === 0) {
    return extractTr181Wlans(device).map(({ index, ssid, enabled, band, totalAssociations }) =>
      ({ index, ssid, enabled, band, totalAssociations }));
  }
  const bands = classifyWlanSlots(slots);
  return slots.map(({ index, wlan, enabled }) => ({
    index,
    ssid: safeString(wlan.SSID),
    enabled,
    band: bands.get(index) ?? '2.4GHz',
    totalAssociations: parseInt(safeString(wlan.TotalAssociations)) || 0,
  }));
}

function extractConnectedDevices(device: any) {
  const devices: any[] = [];

  // Build MAC -> host info map from LAN Hosts DHCP table
  const hostMap = new Map<string, { hostName: string; ipAddress: string }>();
  const hostsBase = device?.InternetGatewayDevice?.LANDevice?.['1']?.Hosts?.Host ?? device?.Device?.Hosts?.Host;
  if (hostsBase && typeof hostsBase === 'object') {
    for (const idx of Object.keys(hostsBase)) {
      if (idx === '_writable' || idx === '_timestamp' || idx === '_object') continue;
      const host = hostsBase[idx];
      if (!host || typeof host !== 'object') continue;
      const mac = safeString(host.MACAddress ?? host.PhysAddress).toLowerCase();
      if (mac && mac !== '-') {
        hostMap.set(mac, {
          hostName: safeString(host.HostName),
          ipAddress: safeString(host.IPAddress),
        });
      }
    }
  }

  // Primary: iterate WLANConfiguration.X.AssociatedDevice.X for actual WiFi clients
  const wlanBase = device?.InternetGatewayDevice?.LANDevice?.['1']?.WLANConfiguration;
  if (wlanBase && typeof wlanBase === 'object') {
    for (const wlanIdx of Object.keys(wlanBase)) {
      if (wlanIdx === '_writable' || wlanIdx === '_timestamp' || wlanIdx === '_object') continue;
      const wlan = wlanBase[wlanIdx];
      if (!wlan || typeof wlan !== 'object') continue;

      const assocBase = wlan.AssociatedDevice;
      if (!assocBase || typeof assocBase !== 'object') continue;

      const ssid = safeString(wlan.SSID);

      for (const idx of Object.keys(assocBase)) {
        if (idx === '_writable' || idx === '_timestamp' || idx === '_object') continue;
        const assoc = assocBase[idx];
        if (!assoc || typeof assoc !== 'object') continue;

        const rawMac =
          safeString(assoc.AssociatedDeviceMACAddress) !== '-'
            ? safeString(assoc.AssociatedDeviceMACAddress)
            : safeString(assoc.MACAddress);
        if (!rawMac || rawMac === '-') continue;

        const macLower = rawMac.toLowerCase();
        const hostInfo = hostMap.get(macLower) ?? { hostName: '-', ipAddress: '-' };

        const rssi =
          safeString(assoc.SignalStrength) !== '-'
            ? safeString(assoc.SignalStrength)
            : safeString(assoc.RSSI) !== '-'
              ? safeString(assoc.RSSI)
              : '-';

        devices.push({
          hostName: hostInfo.hostName !== '-' ? hostInfo.hostName : rawMac,
          ipAddress: hostInfo.ipAddress,
          macAddress: rawMac.toUpperCase(),
          interfaceType: `WiFi (${ssid || 'SSID ' + wlanIdx})`,
          active: true,
          rssi,
        });
      }
    }
  }

  // Fallback: if no AssociatedDevice data, show LAN Hosts table
  if (devices.length === 0 && hostMap.size > 0) {
    const hostsBaseArr = hostsBase;
    if (hostsBaseArr && typeof hostsBaseArr === 'object') {
      for (const idx of Object.keys(hostsBaseArr)) {
        if (idx === '_writable' || idx === '_timestamp' || idx === '_object') continue;
        const host = hostsBaseArr[idx];
        if (!host || typeof host !== 'object') continue;
        devices.push({
          hostName: safeString(host.HostName),
          ipAddress: safeString(host.IPAddress),
          macAddress: safeString(host.MACAddress ?? host.PhysAddress),
          interfaceType: safeString(host.InterfaceType),
          active: safeString(host.Active) === 'true' || safeString(host.Active) === '1',
          rssi: '-',
        });
      }
    }
  }

  return devices;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ deviceId: string }> },
) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { deviceId } = await params;
  if (!deviceId) return NextResponse.json({ error: 'Device ID required' }, { status: 400 });

  // Field technicians must verify the device belongs to a customer
  // in their assigned router/area (passed as query params).
  if (!tech.isAdminUser) {
    const { searchParams } = new URL(req.url);
    const routerId = searchParams.get('routerId') || undefined;
    const areaId = searchParams.get('areaId') || undefined;
    // Technicians have no assigned area (the device list is unfiltered too),
    // so the scope check only applies when a router/area is given.
    if (routerId || areaId) {
      const matchingUser = await prisma.pppoeUser.findFirst({
        where: {
          username: deviceId,
          ...(routerId ? { routerId } : {}),
          ...(areaId ? { areaId } : {}),
        },
        select: { id: true },
      });
      if (!matchingUser) {
        return NextResponse.json(
          { error: 'Device not found in your assigned area' },
          { status: 403 },
        );
      }
    }
  }

  const credentials = await getGenieACSCredentials();
  if (!credentials) {
    return NextResponse.json({ success: false, error: 'GenieACS not configured' }, { status: 400 });
  }

  const { host, username, password } = credentials;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const query = JSON.stringify({ _id: deviceId });
    const response = await fetch(`${host}/devices?query=${encodeURIComponent(query)}`, {
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64'),
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) throw new Error(`GenieACS returned ${response.status}`);

    const devicesRaw = await response.json();
    if (!devicesRaw || devicesRaw.length === 0) {
      return NextResponse.json({ success: false, error: 'Device not found' }, { status: 404 });
    }

    const device = devicesRaw[0];
    const deviceIdObj = device._deviceId || {};

    let tr069IP = getParameterValue(device, pp.tr069IP);
    if (tr069IP !== '-' && tr069IP.includes('://')) tr069IP = extractIPFromURL(tr069IP);

    const connectedDevices = extractConnectedDevices(device);
    const wlanConfigs = extractWlanConfigs(device);

    const detail = {
      _id: String(device._id || ''),
      serialNumber: safeString(deviceIdObj._SerialNumber) !== '-' ? safeString(deviceIdObj._SerialNumber) : getParameterValue(device, pp.serialNumber),
      manufacturer: safeString(deviceIdObj._Manufacturer) !== '-' ? safeString(deviceIdObj._Manufacturer) : getParameterValue(device, pp.manufacturer),
      model: safeString(deviceIdObj._ProductClass) !== '-' ? safeString(deviceIdObj._ProductClass) : getParameterValue(device, pp.model),
      pppoeUsername: getParameterValue(device, pp.pppUsername),
      pppoeIP: getParameterValue(device, pp.pppoeIP),
      tr069IP,
      rxPower: normalizeRxPower(getParameterValue(device, pp.rxPower)),
      txPower: normalizeTxPower(getParameterValue(device, pp.txPower)),
      ponMode: getParameterValue(device, pp.ponMode),
      uptime: getParameterValue(device, pp.uptime),
      macAddress: getParameterValue(device, pp.macAddress),
      softwareVersion: getParameterValue(device, pp.softwareVersion),
      hardwareVersion: getParameterValue(device, pp.hardwareVersion),
      lanIP: getParameterValue(device, pp.lanIP),
      pppoeStatus: getParameterValue(device, pp.pppoeStatus),
      pppoeGateway: getParameterValue(device, pp.pppoeGateway),
      pppoeDNS: getParameterValue(device, pp.pppoeDNS),
      status: getDeviceStatus(device._lastInform),
      lastInform: device._lastInform ? String(device._lastInform) : null,
      totalConnected: connectedDevices.length,
      connectedDevices,
      wlanConfigs,
    };

    return NextResponse.json({ success: true, device: detail });
  } catch (error: any) {
    clearTimeout(timeoutId);
    const msg = error.name === 'AbortError' ? 'Connection timeout.' : error.message || 'Failed to fetch device';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

// POST - Reboot device or set WiFi parameters
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ deviceId: string }> },
) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { deviceId } = await params;
  if (!deviceId) return NextResponse.json({ error: 'Device ID required' }, { status: 400 });

  // Field technicians must verify the device belongs to a customer
  // in their assigned router/area (passed as query params).
  if (!tech.isAdminUser) {
    const { searchParams } = new URL(req.url);
    const routerId = searchParams.get('routerId') || undefined;
    const areaId = searchParams.get('areaId') || undefined;
    // Technicians have no assigned area (the device list is unfiltered too),
    // so the scope check only applies when a router/area is given.
    if (routerId || areaId) {
      const matchingUser = await prisma.pppoeUser.findFirst({
        where: {
          username: deviceId,
          ...(routerId ? { routerId } : {}),
          ...(areaId ? { areaId } : {}),
        },
        select: { id: true },
      });
      if (!matchingUser) {
        return NextResponse.json(
          { error: 'Device not found in your assigned area' },
          { status: 403 },
        );
      }
    }
  }

  const credentials = await getGenieACSCredentials();
  if (!credentials) {
    return NextResponse.json({ success: false, error: 'GenieACS not configured' }, { status: 400 });
  }

  const { host, username, password } = credentials;
  const authHeader = 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64');

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { action } = body;

  // Reboots and WiFi changes reach a customer's device, so each one is
  // recorded under Log Aktivitas with the technician's name.
  const record = (description: string) =>
    logActivity({
      userId: tech.id,
      username: tech.name,
      userRole: 'TECHNICIAN',
      action: action === 'reboot' ? 'ONT_REBOOT' : 'ONT_WIFI_UPDATE',
      description,
      module: 'genieacs',
      status: 'success',
      request: req,
      metadata: { deviceId },
    });

  if (action === 'reboot') {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(
        `${host}/devices/${encodeURIComponent(deviceId)}/tasks?timeout=10000&connection_request`,
        {
          method: 'POST',
          headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'reboot' }),
          signal: controller.signal,
        },
      );
      clearTimeout(timeoutId);
      if (response.ok || response.status === 202) {
        await record(`Reboot ONT ${deviceId}`);
        return NextResponse.json({ success: true, message: 'Reboot task sent successfully' });
      }
      if (response.status === 504) {
        return NextResponse.json({ success: false, error: 'Device offline atau tidak merespons' }, { status: 200 });
      }
      return NextResponse.json({ success: false, error: acsErrorMessage(response.status, await response.text()) }, { status: 200 });
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return NextResponse.json({ success: false, error: 'Connection timeout' }, { status: 200 });
      }
      return NextResponse.json({ success: false, error: error.message || 'Reboot failed' }, { status: 500 });
    }
  }

  if (action === 'setWifi') {
    const { wifiIndex, ssid, wifiPassword } = body;
    // wifiIndex goes into the TR-069 path, so only a small whole number.
    const idx = Number(wifiIndex ?? 1);
    if (!Number.isInteger(idx) || idx < 1 || idx > 32) {
      return NextResponse.json({ error: 'Nomor WiFi tidak valid' }, { status: 400 });
    }
    if (ssid !== undefined && ssid !== '' && (typeof ssid !== 'string' || ssid.length > 32)) {
      return NextResponse.json({ error: 'Nama WiFi maksimal 32 karakter' }, { status: 400 });
    }
    if (wifiPassword && (typeof wifiPassword !== 'string' || wifiPassword.length < 8 || wifiPassword.length > 63)) {
      return NextResponse.json({ error: 'Password WiFi harus 8 sampai 63 karakter' }, { status: 400 });
    }
    let device: any;
    try {
      device = await fetchWifiDevice(credentials, deviceId);
    } catch {
      return NextResponse.json({ success: false, error: 'ACS tidak merespons. Coba lagi.' }, { status: 200 });
    }
    if (!device) return NextResponse.json({ success: false, error: 'Perangkat tidak ditemukan di ACS' }, { status: 200 });
    const target = wifiTarget(device, idx);
    const groups: AcsParamGroup[] = [];
    if (ssid) groups.push({ label: 'Nama WiFi', required: true, params: [[`${target.base}.SSID`, ssid, 'xsd:string']] });
    if (wifiPassword) {
      const group = wifiKeyGroup(target, wifiPassword);
      // GenieACS: satu jalur seperti semula; alias lain bisa ditolak modem.
      groups.push(credentials.provider === 'native' ? group : { ...group, params: [group.params[0]], fallback: undefined });
    }
    if (groups.length === 0) {
      return NextResponse.json({ error: 'No parameters to set' }, { status: 400 });
    }
    try {
      const result = await setAcsParameters(credentials, deviceId, groups, { waitMs: 10000, timeoutMs: 15000 });
      if (result.ok) {
        await record(`Ubah WiFi ${idx} ONT ${deviceId}${ssid ? ` (SSID: ${ssid})` : ''}${wifiPassword ? ', password diganti' : ''}`);
        return NextResponse.json({ success: true, message: 'WiFi settings updated successfully' });
      }
      if (result.status === 504) {
        return NextResponse.json({ success: false, error: 'Device offline atau tidak merespons' }, { status: 200 });
      }
      return NextResponse.json({ success: false, error: result.error }, { status: 200 });
    } catch (error: any) {
      if (error.name === 'AbortError' || error.name === 'TimeoutError') {
        return NextResponse.json({ success: false, error: 'Connection timeout' }, { status: 200 });
      }
      return NextResponse.json({ success: false, error: error.message || 'WiFi update failed' }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
