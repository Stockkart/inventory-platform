// `nx dev desktop`: the shell (main + preload rebuilt on change) pointed at a website you run
// yourself, by default the web app's dev server (`nx dev @inventory-platform/inventory`, port
// 4200). Screens come from that website with its own hot reload; this only runs the shell.
// Runs natively (Electron cannot run in the Alpine dev container).
//
//   DESKTOP_WEB_ORIGIN=http://localhost:4200 pnpm nx dev @inventory-platform/desktop
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const require = createRequire(import.meta.url);
const electronBinary = require('electron');
const webOrigin = process.env.DESKTOP_WEB_ORIGIN || 'http://localhost:4200';

const children = [];
const run = (cmd, args, extraEnv = {}) => {
  const child = spawn(cmd, args, {
    cwd: appDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, DESKTOP_WEB_ORIGIN: webOrigin, ...extraEnv },
  });
  children.push(child);
  return child;
};

const stopAll = () => {
  for (const child of children) child.kill();
};
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

run('node', ['scripts/build-main.mjs', '--watch']);

const waitForWeb = async () => {
  for (let i = 0; i < 240; i++) {
    try {
      const res = await fetch(`${webOrigin}/login`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    if (i === 4) console.log(`[desktop] waiting for the website on ${webOrigin} …`);
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no website answered on ${webOrigin} within 2 minutes`);
};

await waitForWeb();
// Give esbuild a moment to write the first main bundle.
await new Promise((r) => setTimeout(r, 1500));
const electron = run(electronBinary, ['.']);
electron.on('exit', () => {
  stopAll();
  process.exit(0);
});
