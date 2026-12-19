/// <reference types='vitest' />
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: __dirname,
  cacheDir: '../../node_modules/.vite/platform/routing',
  test: {
    name: 'routing',
    environment: 'jsdom',
    passWithNoTests: true,
    include: ['src/**/*.test.ts'],
  },
});
