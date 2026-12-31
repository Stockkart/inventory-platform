/// <reference types='vitest' />
import { defineConfig } from 'vitest/config';

// Unit tests of the main-process logic (pure modules; no Electron runtime needed).
export default defineConfig({
  root: __dirname,
  cacheDir: '../../node_modules/.vite/apps/desktop',
  test: {
    name: 'desktop',
    environment: 'node',
    passWithNoTests: true,
    include: ['src/**/*.test.ts'],
  },
});
