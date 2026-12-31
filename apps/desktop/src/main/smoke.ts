/**
 * Smoke check of a test shell (scripts/smoke.mjs; desktop-live-screens L-R7). Compiled into shells
 * built with DESKTOP_SMOKE=1 only, and active only with STOCKKART_SMOKE=<out dir>. It drives the
 * real window through the cases that matter and writes what it saw to smoke.json:
 *
 * 1. start: the trusted website loads, the bridge is there and answers over IPC;
 * 2. navigation: another origin is refused, an https link and window.open go to the default
 *    browser (recorded here instead of opened), no second window appears;
 * 3. bridge isolation: no bridge in a foreign subframe, nor on a foreign page loaded as the top
 *    document;
 * 4. offline: with the website down the offline page shows (without the bridge), comes back by
 *    itself when the website returns, and its Retry link works.
 *
 * STOCKKART_SMOKE_FOREIGN names a second local origin; its /__down and /__up switch the website
 * proxy of scripts/smoke.mjs off and on.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { app, BrowserWindow, net } from 'electron';

const PAGE_SCRIPT = `(() => ({
  url: location.href,
  title: document.title,
  buildSha: document.querySelector('meta[name="build-sha"]')?.getAttribute('content') ?? null,
  bridgeKeys: Object.keys(window.stockkartDevice ?? {}).sort(),
  hasNodeAccess: typeof require !== 'undefined' || typeof process !== 'undefined',
  bodyText: (document.body?.innerText ?? '').slice(0, 600),
  offlinePage: !!document.querySelector('[data-offline-page]'),
  // The sign-in page's "or" line above Google sign-in: the website hides both on the desktop.
  googleSignIn: [...document.querySelectorAll('[role="separator"]')].some(
    (e) => e.textContent.trim() === 'or',
  ),
}))()`;

interface PageSnapshot {
  url: string;
  title: string;
  buildSha: string | null;
  bridgeKeys: string[];
  hasNodeAccess: boolean;
  bodyText: string;
  offlinePage: boolean;
  googleSignIn: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitFor<T>(
  read: () => Promise<T>,
  ok: (value: T) => boolean,
  timeoutMs: number,
): Promise<{ value: T; ms: number; ok: boolean }> {
  const started = Date.now();
  let value = await read();
  while (!ok(value) && Date.now() - started < timeoutMs) {
    await sleep(250);
    value = await read();
  }
  return { value, ms: Date.now() - started, ok: ok(value) };
}

export interface SmokeHandle {
  recordExternal(url: string): void;
  attach(win: BrowserWindow): void;
}

export function startSmoke(outDir: string, trustedOrigin: string): SmokeHandle {
  const external: string[] = [];
  const foreign = process.env.STOCKKART_SMOKE_FOREIGN ?? '';
  const expectText = process.env.STOCKKART_SMOKE_EXPECT ?? 'Sign In';

  const run = async (win: BrowserWindow) => {
    const contents = win.webContents;
    // Page errors, kept for the report (a blank first screen is otherwise hard to explain).
    const consoleErrors: string[] = [];
    contents.on('console-message', (event) => {
      if (event.level === 'error' || event.level === 'warning') {
        consoleErrors.push(`${event.level}: ${event.message}`.slice(0, 300));
      }
    });
    const snapshot = async (): Promise<PageSnapshot> => {
      try {
        return (await contents.executeJavaScript(PAGE_SCRIPT)) as PageSnapshot;
      } catch {
        return {
          url: contents.getURL(),
          title: '',
          buildSha: null,
          bridgeKeys: [],
          hasNodeAccess: false,
          bodyText: '',
          offlinePage: false,
          googleSignIn: false,
        };
      }
    };
    const onTrustedWithText = (s: PageSnapshot) =>
      s.url.startsWith(trustedOrigin + '/') && s.bodyText.includes(expectText);
    const shot = async (name: string) => {
      const image = await contents.capturePage();
      fs.writeFileSync(path.join(outDir, name), image.toPNG());
    };
    const control = async (what: 'down' | 'up') => {
      await net.fetch(`${foreign}/__${what}`, { cache: 'no-store' });
    };

    // 1. start
    const first = await waitFor(snapshot, onTrustedWithText, 60_000);
    const bridgeInfo = (await contents
      .executeJavaScript('window.stockkartDevice ? window.stockkartDevice.getInfo() : null')
      .catch((e: unknown) => ({ error: String(e) }))) as unknown;
    const start = { ...first.value, windowTitle: win.getTitle(), loadMs: first.ms, bridgeInfo };
    await shot('smoke.png');

    // 2. navigation
    const windowsBefore = BrowserWindow.getAllWindows().length;
    await contents.executeJavaScript(`location.href = ${JSON.stringify(`${foreign}/page`)}`);
    await sleep(1500);
    const afterForeign = contents.getURL();
    await contents.executeJavaScript(`location.href = 'https://example.com/smoke-link'`);
    await sleep(1000);
    const afterHttps = contents.getURL();
    const popup = (await contents.executeJavaScript(
      `window.open('https://example.com/smoke-popup') === null`,
    )) as boolean;
    await sleep(1000);
    const navigation = {
      afterForeign,
      afterHttps,
      windowOpenReturnedNull: popup,
      windowsBefore,
      windowsAfter: BrowserWindow.getAllWindows().length,
      external: [...external],
    };

    // 3. bridge isolation
    await contents.executeJavaScript(`(() => {
      const f = document.createElement('iframe');
      f.src = ${JSON.stringify(`${foreign}/frame`)};
      f.id = 'smoke-foreign-frame';
      document.body.appendChild(f);
    })()`);
    const frameResult = await waitFor(
      async () =>
        contents.mainFrame.frames.find((f) => f.origin === new URL(foreign).origin) ?? null,
      (f) => f !== null,
      10_000,
    );
    const subframeBridge = frameResult.value
      ? ((await frameResult.value.executeJavaScript(
          `typeof window.stockkartDevice + '/' + (typeof require) + '/' + location.origin`,
        )) as string)
      : 'frame did not load';
    await contents.loadURL(`${foreign}/page`).catch(() => undefined);
    const foreignTop = await snapshot();

    // 4. offline
    await contents.loadURL(`${trustedOrigin}/login`).catch(() => undefined);
    await waitFor(snapshot, onTrustedWithText, 30_000);
    await control('down');
    contents.reload();
    const offlineShown = await waitFor(snapshot, (s) => s.offlinePage, 20_000);
    await shot('offline.png');
    await control('up');
    const autoBack = await waitFor(snapshot, onTrustedWithText, 30_000);

    await control('down');
    contents.reload();
    const offlineAgain = await waitFor(snapshot, (s) => s.offlinePage, 20_000);
    await control('up');
    await contents
      .executeJavaScript(`document.getElementById('retry').click()`)
      .catch(() => undefined);
    const retryBack = await waitFor(snapshot, onTrustedWithText, 4_000);

    const report = {
      trustedOrigin,
      foreign,
      consoleErrors,
      start,
      navigation,
      isolation: { subframeBridge, foreignTop },
      offline: {
        shown: offlineShown.value,
        shownMs: offlineShown.ms,
        autoBackOk: autoBack.ok,
        autoBackMs: autoBack.ms,
        againShown: offlineAgain.ok,
        retryButtonOk: retryBack.ok,
        retryButtonMs: retryBack.ms,
      },
    };
    fs.writeFileSync(path.join(outDir, 'smoke.json'), JSON.stringify(report, null, 2));
    return report;
  };

  fs.mkdirSync(outDir, { recursive: true });
  return {
    recordExternal(url) {
      external.push(url);
    },
    attach(win) {
      run(win)
        .then(() => app.exit(0))
        .catch((error: unknown) => {
          process.stderr.write(`smoke failed: ${String(error)}\n`);
          app.exit(1);
        });
    },
  };
}
