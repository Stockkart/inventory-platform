/// <reference types='vitest' />
import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import * as path from 'node:path';
import { generateInventoryWorkspaceAliases } from '../../platform/routing/vite-aliases.mts';

const workspaceRoot = path.resolve(__dirname, '../..');
const appDir = __dirname;

const TEST_FILES = ['src/**/*.test.{ts,tsx}'];
const UI_DIR = 'src/ui/**';
/** React tests outside src/ui (pages, hooks) are .test.tsx and need the DOM too. */
const REACT_TESTS = 'src/**/*.test.tsx';

export default defineConfig({
  root: appDir,
  cacheDir: '../../node_modules/.vite/core/plan',
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: generateInventoryWorkspaceAliases({ workspaceRoot, appDir }),
  },
  test: {
    globals: true,
    passWithNoTests: true,
    setupFiles: ['./vitest.setup.ts'],
    // Vitest 4 dropped `environmentMatchGlobs`; split environments via projects instead.
    // Pure logic under src/lib, src/model, src/api, ... runs in node; React UI and any .test.tsx run in jsdom.
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: TEST_FILES,
          exclude: [...configDefaults.exclude, UI_DIR, REACT_TESTS],
        },
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: [`${UI_DIR}/*.test.{ts,tsx}`, REACT_TESTS],
        },
      },
    ],
  },
});
