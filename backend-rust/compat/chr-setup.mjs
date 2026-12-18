// Prepares a disposable MikroTik CHR for the differential tests: PPP secrets
// and two live sessions, made by L2TP clients on the router dialling its own
// loopback. Uses the legacy backend's RouterOS library.
//
//   CHR_PASSWORD=… node chr-setup.mjs            (CHR_PORT defaults to 18728)

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const legacy = createRequire(path.resolve(here, '../../backend/package.json'));
const { RouterOSAPI } = legacy('node-routeros');

const port = Number(process.env.CHR_PORT || 18728);
const password = process.env.CHR_PASSWORD;
if (!password) throw new Error('CHR_PASSWORD is required');

const connect = async (secret) => {
  const api = new RouterOSAPI({ host: '127.0.0.1', port, user: 'admin', password: secret, timeout: 30 });
  api.on('error', () => {});
  await api.connect();
  return api;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A freshly booted CHR has an empty admin password.
let api;
for (let attempt = 0; !api; attempt++) {
  try {
    api = await connect(password);
  } catch {
    try {
      const first = await connect('');
      await first.write('/user/set', ['=numbers=admin', `=password=${password}`]);
      first.close();
    } catch (error) {
      if (attempt > 90) throw error;
      await sleep(2000);
    }
  }
}

// node-routeros (1.6.9) throws an uncaught exception on the "!empty" reply of
// RouterOS 7.18+ and leaves the command unanswered. So existence is checked by
// trying to add, and the polling below survives an empty result.
process.on('uncaughtException', (error) => {
  if (error?.errno !== 'UNKNOWNREPLY') throw error;
});
const add = async (command, words) => {
  try {
    await api.write(command, words);
  } catch (error) {
    if (!/already|exists|same name/i.test(String(error?.message))) throw error;
  }
};

await api.write('/interface/l2tp-server/server/set', ['=enabled=yes', '=authentication=mschap2', '=use-ipsec=no']);
await add('/ppp/profile/add', ['=name=compat', '=local-address=10.55.0.1', '=remote-address=10.55.0.2']);
for (const [name, secret] of [['user1', 'pw-user1'], ['cust-online', 'pw-online']]) {
  await add('/ppp/secret/add', [`=name=${name}`, `=password=${secret}`, '=service=l2tp', '=profile=compat', `=remote-address=10.55.1.${name.length}`]);
  await add('/interface/l2tp-client/add', [`=name=to-${name}`, '=connect-to=127.0.0.1', `=user=${name}`, `=password=${secret}`, '=random-source-port=yes', '=disabled=no']);
  await api.write('/interface/l2tp-client/set', [`=numbers=to-${name}`, '=random-source-port=yes']);
}

let active = [];
for (let i = 0; i < 30 && active.length < 2; i++) {
  await sleep(2000);
  const printer = await connect(password);
  active = await Promise.race([printer.write('/ppp/active/print'), sleep(5000).then(() => [])]);
  printer.close();
}
const last = await connect(password);
const [resource] = await last.write('/system/resource/print');
last.close();
console.log(`RouterOS ${resource.version}; active PPP: ${active.map((a) => a.name).sort().join(', ') || 'none'}`);
api.close();
process.exit(active.length === 2 ? 0 : 1);
