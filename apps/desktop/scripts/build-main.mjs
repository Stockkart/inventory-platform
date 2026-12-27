// Bundle the main process and the preload script with esbuild.
//
//   node scripts/build-main.mjs            → dist/main/index.cjs, dist/preload/index.cjs
//   node scripts/build-main.mjs --watch    → rebuild on change (used by scripts/dev.mjs)
//
// Everything except `electron` is bundled, so the packaged app ships no node_modules
// (electron-builder.yml lists only dist/ and build/client/). The preload must be CommonJS: it runs
// in a sandboxed renderer where only `require('electron')` exists.
import { build, context } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const pkg = JSON.parse(readFileSync(resolve(appDir, 'package.json'), 'utf8'));
const watch = process.argv.includes('--watch');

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
