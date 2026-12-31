/**
 * The one website the window shows and trusts, and every rule that follows from it
 * (desktop-live-screens L1–L3). Pure and free of any `electron` import so each rule is
 * unit-tested; `harden.ts` and `ipc.ts` wire them to Electron.
 *
 * Origins are compared whole (`new URL(url).origin === trusted`), never with `startsWith`, which
 * `https://stockkart.co.in.attacker.example` would pass.
 */

/** The production website. Test shells get another address at build time only (build-main.mjs). */
export const PRODUCTION_ORIGIN = 'https://stockkart.co.in';

/** Where the window starts; the website sends a signed-out user on to /login. */
export const START_PATH = '/dashboard';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * The origin a shell is built for: https, or plain http on this computer for a test shell
 * pointing at a local website. Anything else (a path, credentials, another scheme) is refused,
 * so a mistyped build variable fails the build instead of shipping.
 */
export function parseTrustedOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`not a web address: ${JSON.stringify(value)}`);
  }
  const secure = url.protocol === 'https:';
  const loopback = url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname);
  if (!secure && !loopback) {
    throw new Error(`must be https:// (or http:// on localhost for a test shell): ${value}`);
  }
  if (url.username || url.password || (url.pathname !== '/' && url.pathname !== '')) {
    throw new Error(`must be an origin only, without a path or credentials: ${value}`);
  }
  if (url.search || url.hash) {
    throw new Error(`must be an origin only, without a query or fragment: ${value}`);
  }
  return url.origin;
}

function originOf(url: string): string | null {
  try {
    const origin = new URL(url).origin;
    // Opaque origins (data:, about:blank, file: on some platforms) are the string 'null'.
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

/** Whether `url` is a page of the trusted website. */
export function isTrustedUrl(url: string, trustedOrigin: string): boolean {
  return originOf(url) === trustedOrigin;
}

/** Where an outside link may go: https pages only, opened in the default browser. */
export function externalTarget(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export type NavigationDecision =
  | { action: 'allow' }
  | { action: 'external'; url: string }
  | { action: 'deny' };

/**
 * A top-level navigation or redirect of the window: the trusted website stays in the window,
 * another https page opens in the default browser, anything else (http, file:, javascript:,
 * custom schemes) goes nowhere.
 */
export function navigationDecision(url: string, trustedOrigin: string): NavigationDecision {
  if (isTrustedUrl(url, trustedOrigin)) return { action: 'allow' };
  const target = externalTarget(url);
  return target ? { action: 'external', url: target } : { action: 'deny' };
}

/**
 * `window.open` and `target="_blank"`: never a second app window. An https address (the website's
 * own pages included, as a browser tab would) opens in the default browser; blank and blob windows
 * are refused, as in the bundled shell.
 */
export function windowOpenDecision(url: string): NavigationDecision {
  const target = externalTarget(url);
  return target ? { action: 'external', url: target } : { action: 'deny' };
}

/** The parts of an IPC sender frame the check reads (Electron's WebFrameMain). */
export interface SenderFrameLike {
  readonly origin: string;
  readonly parent: unknown;
}

/**
 * Whether an IPC message may be acted on: it must come from the top frame of a page of the
 * trusted website. A subframe (an embedded payment or sign-in widget), another site, the offline
 * page, or a frame that has already gone away (null) is refused (L2).
 */
export function isTrustedSender(
  frame: SenderFrameLike | null | undefined,
  trustedOrigin: string,
): boolean {
  if (!frame) return false;
  if (frame.parent !== null) return false;
  return frame.origin === trustedOrigin;
}

/** Which permission a page may get (L3). */
export interface PermissionAsk {
  permission: string;
  /** The page asking: Electron's `requestingUrl` (request handler) or `requestingOrigin` (check). */
  requestingUrl: string;
  /** False for a subframe; undefined when Electron does not say. */
  isMainFrame?: boolean;
  /** For 'openExternal': the link being opened in another program. */
  externalURL?: string;
}

/**
 * Permissions the screens use on a computer, granted to the trusted website's top frame only:
 * - fullscreen: the dashboard's full-screen button (useFullscreen);
 * - clipboard-sanitized-write: the copy buttons (restock order, referral link, join code…);
 * - geolocation: HR settings → "use this computer's location" for the shop's attendance spot.
 * Everything else is refused: camera and microphone (phone-as-scanner runs on the phone),
 * notifications (none are shown), clipboard reading, MIDI, USB/serial/HID, screen capture,
 * pointer lock, idle detection, window management, storage access and any future permission.
 */
export const GRANTED_PERMISSIONS: ReadonlySet<string> = new Set([
  'fullscreen',
  'clipboard-sanitized-write',
  'geolocation',
]);

/** Programs a link may open outside the app: e-mail and phone links on the contact pages. */
const EXTERNAL_SCHEMES = new Set(['mailto:', 'tel:']);

export function isPermissionGranted(ask: PermissionAsk, trustedOrigin: string): boolean {
  if (!isTrustedUrl(ask.requestingUrl, trustedOrigin)) return false;
  if (ask.isMainFrame === false) return false;
  if (ask.permission === 'openExternal') {
    try {
      return EXTERNAL_SCHEMES.has(new URL(ask.externalURL ?? '').protocol);
    } catch {
      return false;
    }
  }
  return GRANTED_PERMISSIONS.has(ask.permission);
}
