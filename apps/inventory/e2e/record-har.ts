/**
 * Records e2e/har/staging.har against staging. Reads only: non-GET requests are aborted.
 * Run: E2E_EMAIL=... E2E_PASSWORD=... E2E_API_URL=https://<staging-api>/api/v1 \
 *      PW_BASE_URL=http://localhost:4318 npx tsx e2e/record-har.ts
 * (the app on PW_BASE_URL must be built with VITE_API_URL=$E2E_API_URL for recording.)
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { RESPONSIVE_ROUTES } from './routes';

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Set ${name} (E2E_EMAIL, E2E_PASSWORD, E2E_API_URL are all required)`);
  return v;
}
const E2E_EMAIL = need('E2E_EMAIL');
const E2E_PASSWORD = need('E2E_PASSWORD');
const E2E_API_URL = need('E2E_API_URL');
const SIZES = [
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];
const baseURL = process.env.PW_BASE_URL ?? 'http://localhost:4318';
const dir = join(import.meta.dirname, 'har');
const harPath = join(dir, 'staging.har');
mkdirSync(dir, { recursive: true });

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL, viewport: SIZES[2] });
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(E2E_EMAIL);
  await page.getByLabel(/password/i).fill(E2E_PASSWORD);
  await page.getByRole('button', { name: /log ?in|sign ?in/i }).click();
  await page.waitForURL(/dashboard|shop-selection/);

  const recordedAt = new Date();
  await page.routeFromHAR(harPath, { update: true, url: '**/api/v1/**' });
  // Installed after login (POST /auth/login must go through) and after the HAR route so it wins:
  // nothing is written to staging.
  await page.route('**/api/v1/**', (route) =>
    ['GET', 'OPTIONS'].includes(route.request().method()) ? route.fallback() : route.abort(),
  );
  // Each layout (phone/tablet/laptop) can fetch different data: visit every route at every size.
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const { path } of RESPONSIVE_ROUTES) {
      await page.goto(path).catch((e) => console.error(`goto failed: ${path}`, String(e)));
      await page
        .waitForLoadState('networkidle')
        .catch((e) => console.error(`networkidle failed: ${path}`, String(e)));
    }
  }
  const storage = await page.evaluate(() => ({ ...window.localStorage }));
  await context.close(); // flushes the HAR
  await browser.close();

  // Scrub: tokens, cookies, real host.
  const apiHost = new URL(E2E_API_URL).host;
  const TOKEN = /(\\?"(?:token|accessToken|refreshToken|idToken)\\?"\s*:\s*\\?")[^"\\]*/gi;
  const SECRET = /^(authorization|cookie|set-cookie|x-auth-token)$/i;
  storage['auth_token'] = 'fake-token';
  for (const k of Object.keys(storage)) storage[k] = storage[k].replace(TOKEN, '$1scrubbed');
  const har = JSON.parse(readFileSync(harPath, 'utf8')) as {
    log: { entries: HarEntry[] };
  };
  for (const { request, response } of har.log.entries) {
    for (const msg of [request, response]) {
      msg.headers = msg.headers.filter((h) => !SECRET.test(h.name));
      msg.cookies = [];
    }
    if (response.content?.text)
      response.content.text = response.content.text.replace(TOKEN, '$1scrubbed');
    if (request.postData?.text)
      request.postData.text = request.postData.text.replace(TOKEN, '$1scrubbed');
  }
  // The login email legitimately appears in the persisted auth user (auth-storage) and in
  // profile/me responses: redact it to a fake address, then fail hard if anything is left.
  const emailForms = [E2E_EMAIL, encodeURIComponent(E2E_EMAIL)].map((e) =>
    e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  const emailRe = new RegExp(emailForms.join('|'), 'gi');
  const redact = (text: string) => text.replace(emailRe, 'test-user@example.invalid');
  const harText = redact(JSON.stringify(har).split(apiHost).join('staging-api.invalid'));
  const storageText = redact(JSON.stringify(storage));
  // The scrub is a denylist: refuse to keep the files if the credentials are still in there.
  for (const secret of [E2E_EMAIL, E2E_PASSWORD]) {
    const re = new RegExp(secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (re.test(harText) || re.test(storageText)) {
      rmSync(harPath, { force: true });
      rmSync(join(dir, 'storage.json'), { force: true });
      throw new Error('Recording still contains the login email or password; files deleted.');
    }
  }
  writeFileSync(harPath, harText);
  writeFileSync(join(dir, 'storage.json'), storageText);
  writeFileSync(join(dir, 'RECORDED_AT'), recordedAt.toISOString());
  console.log(`Recorded ${harPath} at ${recordedAt.toISOString()}`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

interface HarMessage {
  headers: { name: string; value: string }[];
  cookies: unknown[];
  content?: { text?: string };
  postData?: { text?: string };
}
interface HarEntry {
  request: HarMessage;
  response: HarMessage;
}
