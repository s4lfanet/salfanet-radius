// Mints a session token for the test super admin that lives longer than the one hour of the fixtures, so a long load
// series does not run into its expiry (a first series did: every request after the hour answered 401). Run on the VM
// next to compat/; the token goes to stdout only, never to a file. Same payload as generate.mjs.
//   COMPAT_FIXTURES=… node mint-token.mjs [hours]
import { readFileSync } from 'node:fs';
const { encode } = await import('next-auth/jwt');
const secrets = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8')).secrets;
const id = 'super';
console.log(await encode({ token: { id, username: id, name: `Name ${id}`, role: 'SUPER_ADMIN' }, secret: secrets.nextauth, maxAge: 3600 * Number(process.argv[2] || 6) }));
