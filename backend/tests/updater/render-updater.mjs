// Turns the update script that backend/src/app/api/admin/system/changelog/route.ts writes at run time into a plain file,
// so the real script text can be run against a test install (backend/tests/updater/updater-scenarios.sh).
//
//   node render-updater.mjs <route.ts> <appDir> <statusDir> > run-update.sh
//
// The script is a template literal in route.ts; this evaluates it with the same variables the route passes. Nothing here
// edits the script: the scenarios script applies its three isolation patches afterwards, and says so.
import { readFileSync } from 'node:fs';

const [, , routePath, appDir, statusDir] = process.argv;
if (!routePath || !appDir || !statusDir) {
  console.error('usage: render-updater.mjs <route.ts> <appDir> <statusDir>');
  process.exit(2);
}
const source = readFileSync(routePath, 'utf8').replace(/\r\n/g, '\n');
const start = source.indexOf('const script = `');
const end = source.indexOf('`;\n\n    writeFileSync(scriptPath, script);');
if (start < 0 || end < 0) throw new Error('cannot find the script template in route.ts');
const body = source.slice(start + 'const script = `'.length, end);
const render = new Function('appDir', 'RUN_HOME', 'STATUS_DIR', 'STATUS_FILE', 'LOG_FILE', `return \`${body}\`;`);
process.stdout.write(render(appDir, process.env.HOME || '/root', statusDir, `${statusDir}/status.json`, `${statusDir}/update.log`));
