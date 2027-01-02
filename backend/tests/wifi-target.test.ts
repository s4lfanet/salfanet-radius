/** Run with: npx tsx tests/wifi-target.test.ts */
import assert from 'node:assert/strict';
import { tr181SecurityGroup, wifiKeyGroup, wifiTarget } from '../src/lib/genieacs/wifi-target';
import { normalizeTxPower } from '../src/lib/genieacs/tr069-parser';

const tr098 = wifiTarget({ InternetGatewayDevice: {} }, 5);
assert.equal(tr098.base, 'InternetGatewayDevice.LANDevice.1.WLANConfiguration.5');
assert.equal(wifiKeyGroup(tr098, 'rahasia-uji').params[0][0], `${tr098.base}.KeyPassphrase`);
assert.equal(tr181SecurityGroup(tr098, 'WPA2-PSK'), null);

const tr181 = wifiTarget({ Device: { WiFi: { AccessPoint: { '2': { SSIDReference: { _value: 'Device.WiFi.SSID.3.' } } } } } }, 3);
assert.equal(tr181.base, 'Device.WiFi.SSID.3');
assert.equal(wifiKeyGroup(tr181, 'rahasia-uji').params[0][0], 'Device.WiFi.AccessPoint.2.Security.KeyPassphrase');
assert.equal(tr181SecurityGroup(tr181, 'WPA2-PSK')?.params[0][1], 'WPA2-Personal');

assert.equal(normalizeTxPower('2.079058'), '2.08 dBm');
assert.equal(normalizeTxPower('2.1 dBm'), '2.10 dBm');
assert.equal(normalizeTxPower('-'), '-');
assert.equal(normalizeTxPower('17000'), normalizeTxPower('17000'));
console.log('wifi-target: ok');
