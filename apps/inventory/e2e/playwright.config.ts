import { defineConfig } from '@playwright/test';

// No webServer: the server runs on the host (workerd binaries are macOS builds), see README.md.
export default defineConfig({
  testDir: '.',
  testMatch: 'responsive.spec.ts',
  fullyParallel: true,
  reporter: 'list',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: 'disabled' } },
  use: {
    baseURL: process.env.PW_BASE_URL ?? 'http://localhost:4318',
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true },
    },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: 'laptop-1024', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'laptop-1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
});
