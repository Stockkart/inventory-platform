/**
 * No internet, or the website is down (desktop-live-screens L4): instead of a blank window the
 * app shows a small page of its own, "Can't reach StockKart", with a Retry link, and tries again
 * by itself every few seconds until the website answers.
 *
 * The page is a `data:` document built here: no scripts (its CSP allows none), no file access,
 * an opaque origin the preload never trusts (no bridge), and Retry is a plain link to the page
 * that failed, which the navigation rule lets through because it is the trusted website.
 * `createOfflineRetry` is the timing logic, pure so it is tested with a fake clock.
 */

export const AUTO_RETRY_MS = 5_000;

/** Chromium network errors that mean "we never got the page" (not a cancelled navigation). */
export function isUnreachableError(errorCode: number): boolean {
  // -3 ERR_ABORTED: the page itself navigated or the user went elsewhere; not a failure.
  return errorCode !== -3 && errorCode < 0;
}

/** HTTP answers that mean the website itself is down rather than the page having a problem. */
export function isSiteDownStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504 || (status >= 520 && status <= 530);
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The offline page for a failed `target` (always a page of the trusted website). */
export function offlinePageHtml(target: string): string {
  const href = escapeHtml(target);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>StockKart</title>
<style>
  html, body { height: 100%; margin: 0; }
  body { display: flex; align-items: center; justify-content: center; background: #111113;
    color: #ededef; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 26rem; padding: 2rem; text-align: center; }
  h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
  p { margin: 0 0 1.5rem; color: #b5b5bb; }
  a { display: inline-block; padding: 0.6rem 1.6rem; border-radius: 0.5rem; background: #1e3a5f;
    color: #fff; text-decoration: none; font-weight: 600; }
  a:focus-visible { outline: 2px solid #8fb3e8; outline-offset: 2px; }
  small { display: block; margin-top: 1rem; color: #8b8b92; }
</style>
</head>
<body>
<main data-offline-page>
<h1>Can't reach StockKart.</h1>
<p>Check the internet connection.</p>
<a id="retry" href="${href}">Retry</a>
<small>Trying again by itself every few seconds.</small>
</main>
</body>
</html>`;
}

export function offlinePageUrl(target: string): string {
  return `data:text/html;charset=utf-8,${encodeURIComponent(offlinePageHtml(target))}`;
}

export interface OfflineRetryDeps {
  /** Does the website answer for this page now? Never rejects. */
  probe(url: string): Promise<boolean>;
  /** Load the page in the window. */
  load(url: string): void;
  /** Show the offline page for this page. */
  showOffline(url: string): void;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  intervalMs?: number;
}

export interface OfflineRetry {
  /** A load of `url` failed: show the offline page and start trying again. */
  failed(url: string): void;
  /** The website loaded: stop trying. */
  loaded(): void;
  readonly offline: boolean;
  stop(): void;
}

export function createOfflineRetry(deps: OfflineRetryDeps): OfflineRetry {
  const interval = deps.intervalMs ?? AUTO_RETRY_MS;
  let target: string | null = null;
  let timer: unknown = null;
  let stopped = false;

  const clear = () => {
    if (timer !== null) deps.clearTimeout(timer);
    timer = null;
  };

  const schedule = () => {
    clear();
    if (stopped || target === null) return;
    timer = deps.setTimeout(() => {
      timer = null;
      const url = target;
      if (url === null) return;
      void deps.probe(url).then((up) => {
        if (stopped || target !== url) return;
        if (up) {
          deps.load(url);
        } else {
          schedule();
        }
      });
    }, interval);
  };

  return {
    failed(url) {
      if (stopped) return;
      target = url;
      deps.showOffline(url);
      schedule();
    },
    loaded() {
      target = null;
      clear();
    },
    get offline() {
      return target !== null;
    },
    stop() {
      stopped = true;
      target = null;
      clear();
    },
  };
}
