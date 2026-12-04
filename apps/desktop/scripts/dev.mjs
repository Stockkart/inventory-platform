// `nx dev desktop`: the renderer on Vite with hot reload, the main process rebuilt on change, and
// Electron pointed at the dev server. Runs natively (Electron cannot run in the Alpine dev
// container). Needs VITE_API_URL in apps/desktop/.env or the environment, like the web app.
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const require = createRequire(import.meta.url);
const electronBinary = require('electron');
const PORT = 4210;
const devUrl = `http://localhost:${PORT}`;

const children = [];
const run = (cmd, args, extraEnv = {}) => {
  const child = spawn(cmd, args, {
    cwd: appDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...extraEnv },
  });
  children.push(child);
  return child;
};

const stopAll = () => {
  for (const child of children) child.kill();
};
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

run('pnpm', ['exec', 'react-router', 'dev', '--port', String(PORT)]);
run('node', ['scripts/build-main.mjs', '--watch']);

const waitForVite = async () => {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(devUrl);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Vite did not answer on ${devUrl} within 60 s`);
};

await waitForVite();
// Give esbuild a moment to write the first main bundle.
await new Promise((r) => setTimeout(r, 1500));
const electron = run(electronBinary, ['.'], { STOCKKART_DEV_URL: devUrl });
electron.on('exit', () => {
  stopAll();
  process.exit(0);
});
