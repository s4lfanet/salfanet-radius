/**
 * Where an ONT keeps its WiFi settings. TR-098 holds everything under one WLANConfiguration entry;
 * TR-181 splits the name (Device.WiFi.SSID) from the password (Device.WiFi.AccessPoint).
 */
import { basicAuth, wifiPasswordGroup, type AcsCredentials, type AcsParamGroup } from './acs-tasks';
import { tr181AccessPointOf } from './wlan-band';

export interface WifiTarget {
  tr181: boolean;
  /** Object holding SSID and Enable, without a trailing dot. */
  base: string;
  /** TR-181 only: the AccessPoint that carries the security settings. */
  accessPoint: string | null;
}

export function wifiTarget(device: any, index: number): WifiTarget {
  const tr181 = !device?.InternetGatewayDevice && !!device?.Device?.WiFi;
  return {
    tr181,
    base: tr181 ? `Device.WiFi.SSID.${index}` : `InternetGatewayDevice.LANDevice.1.WLANConfiguration.${index}`,
    accessPoint: tr181 ? `Device.WiFi.AccessPoint.${tr181AccessPointOf(device, index) ?? index}` : null,
  };
}

export function wifiKeyGroup(target: WifiTarget, password: string): AcsParamGroup {
  return target.accessPoint
    ? { label: 'Kata sandi WiFi', required: true, params: [[`${target.accessPoint}.Security.KeyPassphrase`, password, 'xsd:string']] }
    : wifiPasswordGroup(target.base, password);
}

const TR181_SECURITY: Record<string, string> = {
  None: 'None',
  'WPA-PSK': 'WPA-Personal',
  'WPA2-PSK': 'WPA2-Personal',
  'WPA-WPA2-PSK': 'WPA-WPA2-Personal',
};

export function tr181SecurityGroup(target: WifiTarget, mode: string): AcsParamGroup | null {
  const value = TR181_SECURITY[mode];
  return target.accessPoint && value
    ? { label: 'Mode keamanan', params: [[`${target.accessPoint}.Security.ModeEnabled`, value, 'xsd:string']] }
    : null;
}

/** The WiFi part of one device document, enough to pick the paths to write. */
export async function fetchWifiDevice(creds: AcsCredentials, deviceId: string): Promise<any | null> {
  const query = encodeURIComponent(JSON.stringify({ _id: deviceId }));
  const projection = encodeURIComponent('InternetGatewayDevice.LANDevice.1.WLANConfiguration,Device.WiFi');
  const res = await fetch(`${creds.host}/devices?query=${query}&projection=${projection}`, {
    headers: { Authorization: basicAuth(creds), Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`ACS menjawab ${res.status}`);
  return (await res.json())?.[0] ?? null;
}
