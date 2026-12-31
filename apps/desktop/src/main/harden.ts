/**
 * Electron wiring of the trust rules in trust.ts (desktop-live-screens L2, L3), applied to every
 * web contents and session the app ever creates, following Electron's security checklist:
 * - navigation: only the trusted website stays in a window; other https links (and redirects,
 *   such as /download/windows → GitHub) open in the default browser; everything else is refused;
 * - new windows: never; https links open in the default browser;
 * - <webview>: never attached;
 * - permissions: only those in `GRANTED_PERMISSIONS`, and only for the website's top frame;
 *   USB/serial/HID device access is refused.
 * Certificate errors are not handled anywhere, so Electron's default (refuse the page) applies,
 * and downloads keep Electron's default save dialog (no `will-download` handler sets a path).
 */
import type { App, Session, WebContents } from 'electron';
import {
  isPermissionGranted,
  navigationDecision,
  windowOpenDecision,
  type NavigationDecision,
} from './trust';

export interface HardenDeps {
  trustedOrigin: string;
  /** Opens an https address in the default browser (`shell.openExternal`; recorded in smoke runs). */
  openExternal(url: string): void;
}

function act(decision: NavigationDecision, openExternal: (url: string) => void): boolean {
  if (decision.action === 'external') openExternal(decision.url);
  return decision.action === 'allow';
}

export function hardenWebContents(contents: WebContents, deps: HardenDeps): void {
  contents.setWindowOpenHandler(({ url }) => {
    act(windowOpenDecision(url), deps.openExternal);
    return { action: 'deny' };
  });

  const guard = (event: { preventDefault(): void }, url: string) => {
    if (!act(navigationDecision(url, deps.trustedOrigin), deps.openExternal)) {
      event.preventDefault();
    }
  };
  // Top-level navigations started by the page (links, location.href, form posts) and server
  // redirects of them. Loads started by the main process itself (loadURL) do not pass here.
  contents.on('will-navigate', guard);
  contents.on('will-redirect', (event) => {
    if (!event.isMainFrame) return;
    guard(event, event.url);
  });

  contents.on('will-attach-webview', (event) => event.preventDefault());
}

export function hardenSession(session: Session, trustedOrigin: string): void {
  session.setPermissionRequestHandler((_contents, permission, callback, details) => {
    callback(
      isPermissionGranted(
        {
          permission,
          requestingUrl: details.requestingUrl,
          isMainFrame: details.isMainFrame,
          externalURL: 'externalURL' in details ? details.externalURL : undefined,
        },
        trustedOrigin,
      ),
    );
  });
  session.setPermissionCheckHandler((_contents, permission, requestingOrigin, details) =>
    isPermissionGranted(
      { permission, requestingUrl: requestingOrigin, isMainFrame: details.isMainFrame },
      trustedOrigin,
    ),
  );
  session.setDevicePermissionHandler(() => false);
}

/** Apply the rules to every web contents and session from now on. Call before any window opens. */
export function hardenApp(app: App, defaultSession: Session, deps: HardenDeps): void {
  hardenSession(defaultSession, deps.trustedOrigin);
  app.on('session-created', (session) => hardenSession(session, deps.trustedOrigin));
  app.on('web-contents-created', (_event, contents) => hardenWebContents(contents, deps));
}
