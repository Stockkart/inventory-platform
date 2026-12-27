// Start the built app headless-ish (under xvfb on Linux), let src/main/smoke.ts record what the
// window shows, then assert the essentials. Used by CI; locally:
//
//   pnpm nx build @inventory-platform/desktop && xvfb-run -a node apps/desktop/scripts/smoke.mjs
//
// Writes smoke.json and smoke.png to apps/desktop/release/smoke/ (or $STOCKKART_SMOKE).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const require = createRequire(import.meta.url);
const electronBinary = require('electron');
const outDir = process.env.STOCKKART_SMOKE || resolve(appDir, 'release', 'smoke');

const expectedBridgeKeys = [
  'checkForUpdates',
  'getInfo',
  'installUpdate',
  'onUpdateStatus',
  'openUpdateDownload',
  // Silent printing is offered on Windows only.
  ...(process.platform === 'win32' ? ['printing'] : []),
];

// A deep route proves the SPA fallback of app://stockkart (no such file as /login exists).
const startPath = process.env.STOCKKART_SMOKE_PATH || '/login';
const run = spawnSync(electronBinary, ['.', '--no-sandbox', '--disable-gpu'], {
  cwd: appDir,
  encoding: 'utf8',
  timeout: 120_000,
  env: {
    ...process.env,
    STOCKKART_SMOKE: outDir,
    STOCKKART_SMOKE_PATH: startPath,
    ELECTRON_ENABLE_LOGGING: '0',
  },
});
if (run.status !== 0) {
  console.error(run.stdout);
  console.error(run.stderr);
  console.error(`electron exited with ${run.status ?? run.signal}`);
  process.exit(1);
}

const report = JSON.parse(readFileSync(resolve(outDir, 'smoke.json'), 'utf8'));
const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};

check(
  report.url === `app://stockkart${startPath}`,
  `page is at ${report.url}, expected app://stockkart${startPath}`,
);
check(
  report.windowTitle === 'StockKart',
  `window title is "${report.windowTitle}", expected "StockKart"`,
);
check(
  typeof report.buildSha === 'string' && report.buildSha.length > 0,
  'build-sha meta is missing',
);
check(
  JSON.stringify(report.bridgeKeys) === JSON.stringify(expectedBridgeKeys),
  `bridge exposes ${JSON.stringify(report.bridgeKeys)}, expected ${JSON.stringify(
    expectedBridgeKeys,
  )}`,
);
check(
  report.hasNodeAccess === false,
  'the page can reach Node (require/process): sandbox or context isolation is off',
);
check(report.bodyText.trim().length > 0, 'the page rendered nothing (blank body)');

console.log(
  `smoke: ${report.url} window "${report.windowTitle}" page "${report.title}" build ${report.buildSha}`,
);
console.log(`smoke: first screen text: ${JSON.stringify(report.bodyText.slice(0, 120))}`);
if (failures.length) {
  for (const f of failures) console.error(`smoke: FAIL ${f}`);
  process.exit(1);
}
console.log(`smoke: ok (${outDir}/smoke.png)`);
