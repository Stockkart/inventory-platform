import { describe, expect, it, vi } from 'vitest';
import type { App, Session, WebContents } from 'electron';
import { hardenApp, hardenSession, hardenWebContents } from './harden';

// Built at run time so lint does not read it as a script URL in the source.
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const SITE = 'https://stockkart.co.in';

type Listener = (...args: unknown[]) => unknown;

function fakeContents() {
  const listeners = new Map<string, Listener>();
  let openHandler: Listener | null = null;
  const contents = {
    on: vi.fn((name: string, fn: Listener) => {
      listeners.set(name, fn);
      return contents;
    }),
    setWindowOpenHandler: vi.fn((fn: Listener) => {
      openHandler = fn;
    }),
  };
  const navigate = (name: 'will-navigate' | 'will-redirect', url: string, isMainFrame = true) => {
    const event = { url, isMainFrame, preventDefault: vi.fn() };
    listeners.get(name)?.(event, url);
    return event.preventDefault.mock.calls.length > 0;
  };
  return {
    contents: contents as unknown as WebContents,
    navigate,
    open: (url: string) => openHandler?.({ url }),
    emit: (name: string, ...args: unknown[]) => listeners.get(name)?.(...args),
  };
}

describe('hardenWebContents (L1, L2)', () => {
  it('keeps the website in the window and refuses or hands out everything else', () => {
    const openExternal = vi.fn();
    const c = fakeContents();
    hardenWebContents(c.contents, { trustedOrigin: SITE, openExternal });

    expect(c.navigate('will-navigate', `${SITE}/dashboard/sell`)).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();

    expect(c.navigate('will-navigate', 'https://www.youtube.com/@stockkart')).toBe(true);
    expect(openExternal).toHaveBeenLastCalledWith('https://www.youtube.com/@stockkart');

    expect(c.navigate('will-navigate', 'http://localhost:4353/')).toBe(true);
    expect(c.navigate('will-navigate', 'file:///etc/passwd')).toBe(true);
    expect(c.navigate('will-navigate', 'https://stockkart.co.in.evil.example/')).toBe(true);
    expect(openExternal).toHaveBeenCalledTimes(2);
  });

  it('refuses a redirect off the website and opens https redirects outside', () => {
    const openExternal = vi.fn();
    const c = fakeContents();
    hardenWebContents(c.contents, { trustedOrigin: SITE, openExternal });
    const github =
      'https://github.com/Stockkart/inventory-platform/releases/latest/download/StockKart-Setup.exe';
    expect(c.navigate('will-redirect', github)).toBe(true);
    expect(openExternal).toHaveBeenCalledWith(github);
    expect(c.navigate('will-redirect', `${SITE}/login`)).toBe(false);
    // Subframe redirects (payment or sign-in widgets) are theirs to make.
    expect(c.navigate('will-redirect', 'https://checkout.razorpay.com/x', false)).toBe(false);
  });

  it('never opens a second window; https links go to the default browser', () => {
    const openExternal = vi.fn();
    const c = fakeContents();
    hardenWebContents(c.contents, { trustedOrigin: SITE, openExternal });
    expect(c.open('https://example.com/a')).toEqual({ action: 'deny' });
    expect(c.open(`${SITE}/privacy`)).toEqual({ action: 'deny' });
    expect(c.open('about:blank')).toEqual({ action: 'deny' });
    expect(c.open(SCRIPT_URL)).toEqual({ action: 'deny' });
    expect(openExternal.mock.calls).toEqual([['https://example.com/a'], [`${SITE}/privacy`]]);
  });

  it('never attaches a <webview>', () => {
    const c = fakeContents();
    hardenWebContents(c.contents, { trustedOrigin: SITE, openExternal: vi.fn() });
    const event = { preventDefault: vi.fn() };
    c.emit('will-attach-webview', event, {}, {});
    expect(event.preventDefault).toHaveBeenCalled();
  });
});

function fakeSession() {
  const handlers: {
    request?: Listener;
    check?: Listener;
    device?: Listener;
  } = {};
  const session = {
    setPermissionRequestHandler: vi.fn((fn: Listener) => (handlers.request = fn)),
    setPermissionCheckHandler: vi.fn((fn: Listener) => (handlers.check = fn)),
    setDevicePermissionHandler: vi.fn((fn: Listener) => (handlers.device = fn)),
  };
  const request = (permission: string, details: Record<string, unknown>) => {
    const callback = vi.fn();
    handlers.request?.({}, permission, callback, details);
    return callback.mock.calls[0]?.[0];
  };
  return {
    session: session as unknown as Session,
    request,
    check: (permission: string, origin: string, details: Record<string, unknown> = {}) =>
      handlers.check?.({}, permission, origin, details),
    device: () => handlers.device?.({}),
  };
}

describe('hardenSession (L3)', () => {
  it('answers permission requests from the rules', () => {
    const s = fakeSession();
    hardenSession(s.session, SITE);
    const top = { requestingUrl: `${SITE}/dashboard`, isMainFrame: true };
    expect(s.request('fullscreen', top)).toBe(true);
    expect(s.request('clipboard-sanitized-write', top)).toBe(true);
    expect(s.request('media', top)).toBe(false);
    expect(s.request('notifications', top)).toBe(false);
    expect(s.request('clipboard-read', top)).toBe(false);
    expect(s.request('geolocation', { ...top, isMainFrame: false })).toBe(false);
    expect(
      s.request('fullscreen', { requestingUrl: 'https://evil.example/', isMainFrame: true }),
    ).toBe(false);
    expect(s.request('openExternal', { ...top, externalURL: 'mailto:a@b.in' })).toBe(true);
    expect(s.request('openExternal', { ...top, externalURL: 'ms-msdt:/id' })).toBe(false);
  });

  it('answers permission checks from the same rules, and refuses device access', () => {
    const s = fakeSession();
    hardenSession(s.session, SITE);
    expect(s.check('clipboard-sanitized-write', SITE, { isMainFrame: true })).toBe(true);
    expect(s.check('clipboard-read', SITE, { isMainFrame: true })).toBe(false);
    expect(s.check('fullscreen', 'https://evil.example', { isMainFrame: true })).toBe(false);
    expect(s.device()).toBe(false);
  });
});

describe('hardenApp', () => {
  it('covers the default session, every later session and every web contents', () => {
    const appListeners = new Map<string, Listener>();
    const app = {
      on: vi.fn((name: string, fn: Listener) => appListeners.set(name, fn)),
    } as unknown as App;
    const defaults = fakeSession();
    hardenApp(app, defaults.session, { trustedOrigin: SITE, openExternal: vi.fn() });
    expect(defaults.request('media', { requestingUrl: SITE, isMainFrame: true })).toBe(false);

    const later = fakeSession();
    appListeners.get('session-created')?.(later.session);
    expect(later.request('media', { requestingUrl: SITE, isMainFrame: true })).toBe(false);

    const c = fakeContents();
    appListeners.get('web-contents-created')?.({}, c.contents);
    expect(c.navigate('will-navigate', 'http://evil.example/')).toBe(true);
  });
});
