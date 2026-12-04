/// <reference types='vitest' />
import { defineConfig, type PluginOption } from 'vite';
import { reactRouter } from '@react-router/dev/vite';
import * as path from 'node:path';
import { generateInventoryWorkspaceAliases } from '../../platform/routing/vite-aliases.mts';

const workspaceRoot = path.resolve(__dirname, '../..');
const appDir = __dirname;

// Renderer build for the desktop app: the shared screens in React Router SPA mode. Electron loads
// the result from app://stockkart/ (src/main/protocol.ts); `nx dev desktop` serves it from this
// Vite dev server instead.
export default defineConfig({
  root: appDir,
  cacheDir: '../../node_modules/.vite/apps/desktop',
  // Logos, icons and home-page screenshots are the web app's static files; one copy, shared.
  publicDir: path.resolve(workspaceRoot, 'apps/inventory/public'),
  server: {
    port: 4210,
    host: 'localhost',
    strictPort: true,
  },
  plugins: (process.env.VITEST ? [] : [reactRouter()]) as PluginOption[],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: generateInventoryWorkspaceAliases({ workspaceRoot, appDir }),
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: false,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
  test: {
    name: 'desktop',
    environment: 'node',
    passWithNoTests: true,
    include: ['src/**/*.test.ts'],
  },
});
