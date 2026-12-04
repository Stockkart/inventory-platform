/**
 * Smoke check used by CI (and `STOCKKART_SMOKE=<out dir> electron .` locally under xvfb): once the
 * first page has loaded, record what the window shows and what the page can see of the bridge,
 * save a screenshot, print the findings as JSON and quit. Never active in a packaged app.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { BrowserWindow } from 'electron';

export interface SmokeReport {
  url: string;
  /** The window's title bar (the app name; the page's own <title> never replaces it). */
  windowTitle: string;
  /** The page's document.title, set by the route's meta. */
  title: string;
  buildSha: string | null;
  bridgeKeys: string[];
  hasNodeAccess: boolean;
  bodyText: string;
}

export const SMOKE_SCRIPT = `(() => ({
  url: location.href,
  title: document.title,
  buildSha: document.querySelector('meta[name="build-sha"]')?.getAttribute('content') ?? null,
  bridgeKeys: Object.keys(window.stockkartDevice ?? {}).sort(),
  hasNodeAccess: typeof require !== 'undefined' || typeof process !== 'undefined',
  bodyText: (document.body?.innerText ?? '').slice(0, 400),
}))()`;

export async function runSmoke(win: BrowserWindow, outDir: string): Promise<SmokeReport> {
  // Give the client router a moment to render the first screen after the HTML loaded.
  await new Promise((r) => setTimeout(r, 2500));
  const fromPage = (await win.webContents.executeJavaScript(SMOKE_SCRIPT)) as Omit<
    SmokeReport,
    'windowTitle'
  >;
  const report: SmokeReport = { ...fromPage, windowTitle: win.getTitle() };
  fs.mkdirSync(outDir, { recursive: true });
  const image = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'smoke.png'), image.toPNG());
  fs.writeFileSync(path.join(outDir, 'smoke.json'), JSON.stringify(report, null, 2));
  return report;
}
