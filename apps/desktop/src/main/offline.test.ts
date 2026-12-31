import { describe, expect, it, vi } from 'vitest';
import {
  AUTO_RETRY_MS,
  createOfflineRetry,
  isSiteDownStatus,
  isUnreachableError,
  offlinePageHtml,
  offlinePageUrl,
} from './offline';

const PAGE = 'https://stockkart.co.in/dashboard/sell';

function setup(probeAnswers: boolean[]) {
  const timers: { fn: () => void; ms: number; id: number }[] = [];
  let next = 1;
  const deps = {
    probe: vi.fn(async () => probeAnswers.shift() ?? false),
    load: vi.fn(),
    showOffline: vi.fn(),
    setTimeout: vi.fn((fn: () => void, ms: number) => {
      const id = next++;
      timers.push({ fn, ms, id });
      return id;
    }),
    clearTimeout: vi.fn((id: unknown) => {
      const i = timers.findIndex((t) => t.id === id);
      if (i >= 0) timers.splice(i, 1);
    }),
  };
  const fire = async () => {
    const t = timers.shift();
    if (!t) throw new Error('no timer pending');
    t.fn();
    await Promise.resolve();
    await Promise.resolve();
  };
  return { deps, timers, fire, retry: createOfflineRetry(deps) };
}

describe('createOfflineRetry (L4)', () => {
  it('shows the offline page at once and retries every few seconds until the site answers', async () => {
    const { deps, timers, fire, retry } = setup([false, false, true]);
    retry.failed(PAGE);
    expect(deps.showOffline).toHaveBeenCalledWith(PAGE);
    expect(retry.offline).toBe(true);
    expect(timers).toHaveLength(1);
    expect(timers[0].ms).toBe(AUTO_RETRY_MS);

    await fire();
    expect(deps.probe).toHaveBeenCalledWith(PAGE);
    expect(deps.load).not.toHaveBeenCalled();
    expect(timers).toHaveLength(1);

    await fire();
    expect(deps.load).not.toHaveBeenCalled();

    await fire();
    expect(deps.load).toHaveBeenCalledWith(PAGE);
    expect(deps.probe).toHaveBeenCalledTimes(3);
    // The offline page is never reloaded while waiting: no flicker.
    expect(deps.showOffline).toHaveBeenCalledTimes(1);
  });

  it('stops trying once the website loaded (e.g. after the Retry link)', async () => {
    const { deps, timers, retry } = setup([]);
    retry.failed(PAGE);
    retry.loaded();
    expect(retry.offline).toBe(false);
    expect(timers).toHaveLength(0);
    expect(deps.probe).not.toHaveBeenCalled();
  });

  it('ignores a probe answer that arrives after the website already came back', async () => {
    const { deps, timers, retry } = setup([true]);
    retry.failed(PAGE);
    const t = timers.shift();
    t?.fn();
    retry.loaded();
    await Promise.resolve();
    await Promise.resolve();
    expect(deps.load).not.toHaveBeenCalled();
  });

  it('starts over for a new failed page and stops for good after stop()', async () => {
    const { deps, timers, retry } = setup([]);
    retry.failed(PAGE);
    retry.failed('https://stockkart.co.in/login');
    expect(timers).toHaveLength(1);
    retry.stop();
    expect(timers).toHaveLength(0);
    retry.failed(PAGE);
    expect(deps.showOffline).toHaveBeenCalledTimes(2);
  });
});

describe('what counts as unreachable', () => {
  it('network errors do, a cancelled navigation does not', () => {
    expect(isUnreachableError(-106)).toBe(true); // ERR_INTERNET_DISCONNECTED
    expect(isUnreachableError(-102)).toBe(true); // ERR_CONNECTION_REFUSED
    expect(isUnreachableError(-105)).toBe(true); // ERR_NAME_NOT_RESOLVED
    expect(isUnreachableError(-200)).toBe(true); // ERR_CERT_COMMON_NAME_INVALID: never ignored
    expect(isUnreachableError(-3)).toBe(false); // ERR_ABORTED
    expect(isUnreachableError(0)).toBe(false);
  });

  it('gateway and Cloudflare errors do, other answers do not', () => {
    for (const s of [502, 503, 504, 520, 522, 524, 530]) expect(isSiteDownStatus(s)).toBe(true);
    for (const s of [200, 302, 404, 500, 501, 505]) expect(isSiteDownStatus(s)).toBe(false);
  });
});

describe('offline page', () => {
  it('says what is wrong, links Retry to the failed page and runs no scripts', () => {
    const html = offlinePageHtml(PAGE);
    expect(html).toContain("Can't reach StockKart.");
    expect(html).toContain('Check the internet connection.');
    expect(html).toContain(`href="${PAGE}"`);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/<script/i);
  });

  it('escapes the address', () => {
    const html = offlinePageHtml('https://stockkart.co.in/x?a="><script>alert(1)</script>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#34;&#62;&#60;script&#62;');
  });

  it('is a data: page (no file access, opaque origin)', () => {
    expect(offlinePageUrl(PAGE).startsWith('data:text/html;charset=utf-8,')).toBe(true);
  });
});
