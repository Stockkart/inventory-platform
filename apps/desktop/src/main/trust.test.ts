import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  externalTarget,
  isPermissionGranted,
  isTrustedSender,
  isTrustedUrl,
  navigationDecision,
  parseTrustedOrigin,
  PRODUCTION_ORIGIN,
  windowOpenDecision,
} from './trust';

// Built at run time so lint does not read it as a script URL in the source.
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const SITE = PRODUCTION_ORIGIN;

describe('parseTrustedOrigin', () => {
  it('accepts https origins and local http test origins', () => {
    expect(parseTrustedOrigin('https://stockkart.co.in')).toBe(SITE);
    expect(parseTrustedOrigin('https://stockkart.co.in/')).toBe(SITE);
    expect(parseTrustedOrigin('https://stockkart-web-staging.stockkart.workers.dev')).toBe(
      'https://stockkart-web-staging.stockkart.workers.dev',
    );
    expect(parseTrustedOrigin('http://localhost:4352')).toBe('http://localhost:4352');
    expect(parseTrustedOrigin('http://127.0.0.1:4352')).toBe('http://127.0.0.1:4352');
  });

  it('refuses anything else', () => {
    for (const bad of [
      'http://stockkart.co.in',
      'http://192.168.1.5:4200',
      'https://stockkart.co.in/dashboard',
      'https://user:pw@stockkart.co.in',
      'https://stockkart.co.in?x=1',
      'file:///C:/app',
      'app://stockkart',
      'stockkart.co.in',
      '',
    ]) {
      expect(() => parseTrustedOrigin(bad), bad).toThrow();
    }
  });
});

describe('isTrustedUrl', () => {
  it('matches the whole origin, not a prefix', () => {
    expect(isTrustedUrl('https://stockkart.co.in/dashboard/sell?x=1#a', SITE)).toBe(true);
    expect(isTrustedUrl('https://stockkart.co.in', SITE)).toBe(true);
    expect(isTrustedUrl('https://stockkart.co.in:443/login', SITE)).toBe(true);
    for (const other of [
      'https://stockkart.co.in.attacker.example/login',
      'https://www.stockkart.co.in/login',
      'https://evil.example/https://stockkart.co.in',
      'http://stockkart.co.in/login',
      'https://stockkart.co.in:8443/login',
      'https://user@stockkart.co.in.evil.example/',
      'app://stockkart/dashboard',
      'data:text/html,hi',
      'about:blank',
      'blob:https://evil.example/123',
      SCRIPT_URL,
      'not a url',
    ]) {
      expect(isTrustedUrl(other, SITE), other).toBe(false);
    }
  });

  it('never trusts a host that merely starts or ends with the trusted one', () => {
    const suffix = fc.stringMatching(/^[a-z0-9-]{1,12}$/);
    fc.assert(
      fc.property(suffix, (s) => {
        expect(isTrustedUrl(`https://stockkart.co.in.${s}.example/`, SITE)).toBe(false);
        expect(isTrustedUrl(`https://${s}stockkart.co.in/`, SITE)).toBe(false);
        expect(isTrustedUrl(`https://${s}.stockkart.co.in/`, SITE)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});

describe('navigationDecision (L2)', () => {
  it('keeps the website in the window', () => {
    expect(navigationDecision('https://stockkart.co.in/dashboard/sell', SITE)).toEqual({
      action: 'allow',
    });
  });

  it('sends other https pages to the default browser', () => {
    expect(navigationDecision('https://www.youtube.com/watch?v=1', SITE)).toEqual({
      action: 'external',
      url: 'https://www.youtube.com/watch?v=1',
    });
    // The website's /download/windows redirects to GitHub: that redirect leaves the window.
    expect(
      navigationDecision(
        'https://github.com/Stockkart/inventory-platform/releases/latest/download/StockKart-Setup.exe',
        SITE,
      ).action,
    ).toBe('external');
  });

  it('refuses everything else outright', () => {
    for (const url of [
      'http://example.com/',
      'http://localhost:4200/',
      'file:///etc/passwd',
      SCRIPT_URL,
      'data:text/html,<script>1</script>',
      'ms-settings:privacy',
      'smb://server/share',
      'not a url',
    ]) {
      expect(navigationDecision(url, SITE), url).toEqual({ action: 'deny' });
    }
  });

  it('lets a local test origin navigate within itself only', () => {
    const local = 'http://localhost:4352';
    expect(navigationDecision('http://localhost:4352/login', local).action).toBe('allow');
    expect(navigationDecision('http://127.0.0.1:4352/login', local).action).toBe('deny');
    expect(navigationDecision('http://localhost:4353/login', local).action).toBe('deny');
  });
});

describe('windowOpenDecision', () => {
  it('never opens an app window; https goes to the default browser, the rest nowhere', () => {
    expect(windowOpenDecision('https://example.com/x')).toEqual({
      action: 'external',
      url: 'https://example.com/x',
    });
    expect(windowOpenDecision('https://stockkart.co.in/privacy').action).toBe('external');
    for (const url of ['', 'about:blank', 'blob:https://stockkart.co.in/1', 'http://x.test/']) {
      expect(windowOpenDecision(url).action, url).toBe('deny');
    }
  });

  it('externalTarget passes https only', () => {
    expect(externalTarget('https://stockkart.co.in/help')).toBe('https://stockkart.co.in/help');
    expect(externalTarget('http://example.test')).toBeNull();
    expect(externalTarget('file:///etc/passwd')).toBeNull();
    expect(externalTarget(['javascript', 'alert(1)'].join(':'))).toBeNull();
    expect(externalTarget('not a url')).toBeNull();
  });
});

describe('isTrustedSender (L2, IPC)', () => {
  it('accepts only the top frame of the trusted website', () => {
    expect(isTrustedSender({ origin: SITE, parent: null }, SITE)).toBe(true);
  });

  it('refuses subframes, other sites, the offline page and vanished frames', () => {
    const top = { origin: SITE, parent: null };
    expect(isTrustedSender({ origin: SITE, parent: top }, SITE)).toBe(false);
    expect(isTrustedSender({ origin: 'https://checkout.razorpay.com', parent: top }, SITE)).toBe(
      false,
    );
    expect(isTrustedSender({ origin: 'https://evil.example', parent: null }, SITE)).toBe(false);
    expect(isTrustedSender({ origin: 'null', parent: null }, SITE)).toBe(false);
    expect(isTrustedSender({ origin: 'app://stockkart', parent: null }, SITE)).toBe(false);
    expect(isTrustedSender(null, SITE)).toBe(false);
    expect(isTrustedSender(undefined, SITE)).toBe(false);
  });
});

describe('isPermissionGranted (L3)', () => {
  const ask = (
    permission: string,
    extra: Partial<Parameters<typeof isPermissionGranted>[0]> = {},
  ) =>
    isPermissionGranted(
      { permission, requestingUrl: `${SITE}/dashboard/hr`, isMainFrame: true, ...extra },
      SITE,
    );

  it('grants what the screens use, to the website top frame', () => {
    expect(ask('fullscreen')).toBe(true);
    expect(ask('clipboard-sanitized-write')).toBe(true);
    expect(ask('geolocation')).toBe(true);
    expect(ask('openExternal', { externalURL: 'mailto:help@stockkart.co.in' })).toBe(true);
    expect(ask('openExternal', { externalURL: 'tel:+919876543210' })).toBe(true);
  });

  it('refuses everything else', () => {
    for (const permission of [
      'media',
      'notifications',
      'clipboard-read',
      'midi',
      'midiSysex',
      'pointerLock',
      'keyboardLock',
      'display-capture',
      'idle-detection',
      'window-management',
      'storage-access',
      'top-level-storage-access',
      'hid',
      'serial',
      'usb',
      'speaker-selection',
      'mediaKeySystem',
      'unknown',
      'a-future-permission',
    ]) {
      expect(ask(permission), permission).toBe(false);
    }
    expect(ask('openExternal', { externalURL: 'ms-settings:privacy' })).toBe(false);
    expect(ask('openExternal', { externalURL: 'file:///C:/Windows/system32/calc.exe' })).toBe(
      false,
    );
    expect(ask('openExternal', {})).toBe(false);
  });

  it('refuses every permission to other sites and to subframes', () => {
    for (const permission of ['fullscreen', 'clipboard-sanitized-write', 'geolocation']) {
      expect(ask(permission, { requestingUrl: 'https://evil.example/' }), permission).toBe(false);
      expect(ask(permission, { requestingUrl: 'https://checkout.razorpay.com/' })).toBe(false);
      expect(ask(permission, { isMainFrame: false }), permission).toBe(false);
      expect(ask(permission, { requestingUrl: 'data:text/html,x' })).toBe(false);
    }
  });

  it('accepts an origin as well as a page address (permission check handler)', () => {
    expect(ask('fullscreen', { requestingUrl: SITE, isMainFrame: undefined })).toBe(true);
  });
});
