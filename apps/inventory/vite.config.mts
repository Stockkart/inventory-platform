/// <reference types='vitest' />
import { defineConfig, type PluginOption } from 'vite';
import { reactRouter } from '@react-router/dev/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import * as path from 'node:path';
import { generateInventoryWorkspaceAliases } from '../../platform/routing/vite-aliases.mts';

const workspaceRoot = path.resolve(__dirname, '../..');
const appDir = __dirname;

export default defineConfig(({ command }) => ({
  root: appDir,
  cacheDir: '../../node_modules/.vite/apps/inventory',
  server: {
    port: 4200,
    host: 'localhost',
    ...(process.env.VITE_ALLOWED_HOSTS
      ? {
          allowedHosts: process.env.VITE_ALLOWED_HOSTS.split(',')
            .map((h) => h.trim())
            .filter(Boolean),
        }
      : {}),
  },
  preview: {
    port: 4300,
    host: 'localhost',
  },
  // cloudflare() builds the server render as a Worker (apps/inventory/wrangler.jsonc); it must come
  // before reactRouter(). Build only: `nx dev` keeps React Router's Node dev server, because the
  // Docker dev image is Alpine and Cloudflare's runtime (workerd) needs glibc. To run the built
  // Worker locally: `nx build inventory`, then `wrangler dev` in apps/inventory (Node 22+).
  plugins: (process.env.VITEST
    ? []
    : command === 'build'
    ? [cloudflare({ viteEnvironment: { name: 'ssr' } }), reactRouter()]
    : [reactRouter()]) as PluginOption[],
  resolve: {
    // Prefer one React copy across workspace packages (do not hard-alias —
    // that bypasses package exports and breaks SSR with "module is not defined").
    dedupe: ['react', 'react-dom'],
    alias: generateInventoryWorkspaceAliases({ workspaceRoot, appDir }),
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
  ssr: {
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
}));
