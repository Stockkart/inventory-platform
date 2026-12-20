import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { KNOWN_OVERFLOW, RESPONSIVE_ROUTES } from './routes';

const HAR_DIR = join(import.meta.dirname, 'har');
const HAR = join(HAR_DIR, 'staging.har');
const RECORDED_AT_FILE = join(HAR_DIR, 'RECORDED_AT');
const STORAGE_FILE = join(HAR_DIR, 'storage.json');

const ready = [HAR, RECORDED_AT_FILE, STORAGE_FILE].every(existsSync);
test.skip(!ready, 'No recorded HAR in e2e/har/. Run record-har.ts first (see e2e/README.md).');

const OVERFLOW_PROJECTS = ['phone', 'tablet', 'laptop-1024'];
const SCREENSHOT_PROJECTS = ['laptop-1024', 'laptop-1280'];

let apiFailures: string[] = [];

test.beforeEach(async ({ page }) => {
  apiFailures = [];
  await page.routeFromHAR(HAR, { notFound: 'abort', url: '**/api/v1/**' });
  await page.clock.setFixedTime(new Date(readFileSync(RECORDED_AT_FILE, 'utf8').trim()));
  // Fake token + recorded shop id: the HAR answers every request, no real auth happens.
  const storage = JSON.parse(readFileSync(STORAGE_FILE, 'utf8')) as Record<string, string>;
  await page.addInitScript((entries) => {
    for (const [k, v] of Object.entries(entries)) window.localStorage.setItem(k, v);
  }, storage);
  page.on('requestfailed', (request) => {
    if (request.url().includes('/api/v1/')) apiFailures.push(request.url());
  });
});

test.afterEach(() => {
  // A request the HAR cannot answer would screenshot an error state; fail instead.
  expect(apiFailures, 'API requests missing from the HAR').toEqual([]);
});

async function open(page: import('@playwright/test').Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

for (const { path, name } of RESPONSIVE_ROUTES) {
  test(`no horizontal overflow: ${name}`, async ({ page }, info) => {
    test.skip(!OVERFLOW_PROJECTS.includes(info.project.name), 'overflow runs on narrow/1024 only');
    const known = (KNOWN_OVERFLOW[name] ?? []) as string[];
    await open(page, path);
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    // Checked in the body (not via test.fail) so a blocked API request is never hidden by inversion.
    expect(apiFailures, 'API requests missing from the HAR').toEqual([]);
    // Known overflow must still overflow; when a fix lands this fails: remove it from KNOWN_OVERFLOW.
    expect(fits, known.includes(info.project.name) ? 'known overflow went away' : 'overflows').toBe(
      !known.includes(info.project.name),
    );
  });

  test(`laptop screenshot matches main: ${name}`, async ({ page }, info) => {
    test.skip(!SCREENSHOT_PROJECTS.includes(info.project.name), 'laptop projects only');
    await open(page, path);
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
}

test('phone drawer reaches every nav section', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'drawer is phone-only');
  await open(page, '/dashboard/product-search');
  await page.getByRole('button', { name: 'Open menu' }).click();
  // The closed drawer is only translated off-screen, so assert the open one is really in view.
  await expect(page.locator('[class*="sidebarOpen"]')).toBeInViewport();
  // Group headers are the expandable buttons inside navGroupBlock (ui-kit AppShell class, hashed suffix).
  const groups = page.locator('[class*="navGroupBlock"] > button[aria-expanded]');
  const count = await groups.count();
  expect(count, 'no nav groups found').toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const group = groups.nth(i);
    await group.scrollIntoViewIfNeeded();
    await expect(group).toBeInViewport();
  }
});

test('pagination compact on phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phone-only');
  await open(page, '/dashboard/history');
  const bar = page.getByRole('navigation', { name: 'Pagination' }).first();
  await expect(bar.getByRole('button', { name: 'Previous' })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Next' })).toBeVisible();
  // The bar shows prev, the current page ("Page N ...") and next; there are no page-number buttons.
  await expect(bar.getByText(/^Page \d+/)).toBeVisible();
  const fits = await bar.evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(fits, 'pagination bar overflows').toBe(true);
});

test('no hover-only controls on touch', async ({ page }, info) => {
  test.skip(!['phone', 'tablet'].includes(info.project.name), 'touch projects only');
  for (const path of ['/dashboard/product-search', '/dashboard/history']) {
    await open(page, path);
    // toBeVisible treats opacity 0 as visible, so read the computed style directly.
    const hidden = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .filter((el) => {
          if (el.closest('[aria-hidden="true"], [inert]')) return false;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return false;
          for (let n: Element | null = el; n; n = n.parentElement) {
            if (getComputedStyle(n).display === 'none') return false;
          }
          const cs = getComputedStyle(el);
          return cs.opacity === '0' || cs.visibility === 'hidden';
        })
        .map(
          (el) => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim() || el.className,
        ),
    );
    expect(hidden, `hidden buttons on ${path}`).toEqual([]);
  }
});

test('entry layout switch is shown on touch and hidden on a laptop with a mouse', async ({
  page,
}, info) => {
  const touch = ['phone', 'tablet'].includes(info.project.name);
  test.skip(!touch && info.project.name !== 'laptop-1280', 'phone, tablet and laptop-1280 only');
  for (const path of ['/dashboard/scan-sell', '/dashboard/product-entry', '/dashboard/checkout']) {
    await open(page, path);
    const entrySwitch = page.getByRole('group', { name: 'Entry layout' });
    await expect(entrySwitch, path).toBeVisible({ visible: touch });
    if (touch) {
      await expect(entrySwitch.getByRole('button', { name: 'Cards' })).toBeVisible();
      await expect(entrySwitch.getByRole('button', { name: 'Grid' })).toBeVisible();
    }
  }
});
