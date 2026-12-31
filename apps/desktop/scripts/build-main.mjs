// Bundle the main process and the preload script with esbuild.
//
//   node scripts/build-main.mjs            → dist/main/index.cjs, dist/preload/index.cjs
//   node scripts/build-main.mjs --watch    → rebuild on change (used by scripts/dev.mjs)
//
// Everything except `electron` is bundled, so the packaged app ships no node_modules
// (electron-builder.yml lists only dist/). The preload must be CommonJS: it runs in a sandboxed
// renderer where only `require('electron')` exists.
//
// The window shows the live website (desktop-live-screens L1). Its address is baked in here:
//   DESKTOP_WEB_ORIGIN  default https://stockkart.co.in; a test shell may name another https
//                       origin (staging) or http://localhost:<port> / http://127.0.0.1:<port>.
//   DESKTOP_SMOKE=1     compile the smoke check in (scripts/smoke.mjs); refused for production.
// dist/build-info.json records both so the release workflow can check what it is shipping.
import { build, context } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const pkg = JSON.parse(readFileSync(resolve(appDir, 'package.json'), 'utf8'));
const watch = process.argv.includes('--watch');

const PRODUCTION_ORIGIN = 'https://stockkart.co.in';
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
/** Same rule as parseTrustedOrigin in src/main/trust.ts, checked here so a bad value fails the build. */
function webOrigin(value) {
  const url = new URL(value);
  const ok = url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK.has(url.hostname));
  if (!ok || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error(
      `DESKTOP_WEB_ORIGIN must be an https origin (or http://localhost:<port>), got ${value}`,
    );
  }
  return url.origin;
}
const origin = webOrigin(process.env.DESKTOP_WEB_ORIGIN || PRODUCTION_ORIGIN);
const smokeBuild = process.env.DESKTOP_SMOKE === '1';
if (smokeBuild && origin === PRODUCTION_ORIGIN) {
  throw new Error('DESKTOP_SMOKE=1 is for test shells; set DESKTOP_WEB_ORIGIN to a test website');
}

const buildSha = process.env.VITE_BUILD_SHA || 'local';
const releasesUrl =
  process.env.DESKTOP_RELEASES_URL ||
  'https://github.com/Stockkart/inventory-platform/releases/latest';

/** @type {import('esbuild').BuildOptions} */
const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  sourcemap: true,
  external: ['electron'],
  absWorkingDir: appDir,
  logLevel: 'info',
  // The main process may import the pure-TS hotkey table from platform/shell (no React).
  alias: {
    '@inventory-platform/shell/hotkeys': resolve(
      appDir,
      '../../platform/shell/src/lib/dashboardHotkeys.ts',
    ),
  },
  define: {
    __BUILD_SHA__: JSON.stringify(buildSha),
    __RELEASES_URL__: JSON.stringify(releasesUrl),
    __MAC_UPDATES_INSTALLABLE__: 'false',
    __WEB_ORIGIN__: JSON.stringify(origin),
    __SMOKE_BUILD__: JSON.stringify(smokeBuild),
    'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production'),
  },
};

/** @type {import('esbuild').BuildOptions[]} */
const targets = [
  { ...common, entryPoints: ['src/main/index.ts'], outfile: 'dist/main/index.cjs' },
  { ...common, entryPoints: ['src/preload/index.ts'], outfile: 'dist/preload/index.cjs' },
];

targets.push({
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'chrome140',
  entryPoints: ['src/print-page/index.ts'],
  outfile: 'dist/print-page/index.js',
  absWorkingDir: appDir,
  logLevel: 'info',
  minify: !watch,
});
mkdirSync(resolve(appDir, 'dist/print-page'), { recursive: true });
writeFileSync(
  resolve(appDir, 'dist/build-info.json'),
  JSON.stringify({ version: pkg.version, webOrigin: origin, smoke: smokeBuild, buildSha }, null, 2),
);
if (origin !== PRODUCTION_ORIGIN) {
  console.log(`[desktop] TEST SHELL: the window shows ${origin}${smokeBuild ? ' (smoke)' : ''}`);
}
copyFileSync(
  resolve(appDir, 'src/print-page/index.html'),
  resolve(appDir, 'dist/print-page/index.html'),
);

if (watch) {
  for (const options of targets) {
    const ctx = await context(options);
    await ctx.watch();
  }
  console.log(`[desktop] watching main + preload (version ${pkg.version})`);
} else {
  for (const options of targets) {
    await build(options);
  }
}
