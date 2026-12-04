/**
 * Self-updates from the repo's GitHub Releases (electron-updater, GitHub provider; the repo is
 * public so no token is needed to read releases). Checks on start and every 4 hours; downloads in
 * the background; the page shows a one-line notice when a download is ready (platform/shell
 * UpdateNotice) and the user restarts when it suits. Silent on errors: offline shops must never
 * see an update error.
 *
 * `reduceUpdateEvent` is the state machine, pure and tested; `startUpdater` wires it to
 * electron-updater's events.
 */
import type { UpdateStatus } from '@inventory-platform/device';

export type UpdaterEvent =
  | { type: 'checking' }
  | { type: 'available'; version: string }
  | { type: 'not-available' }
  | { type: 'progress'; percent: number }
  | { type: 'downloaded'; version: string }
  | { type: 'error'; message: string };

export interface UpdaterPolicy {
  /**
   * Whether a downloaded update can install itself. False for unsigned Mac builds: macOS refuses
   * to swap an unsigned app, so the user is sent to the download page instead (D5).
   */
  canInstall: boolean;
  /** Page a user downloads from when the app cannot install (the GitHub Release). */
  downloadUrl: string;
}

export const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

export function reduceUpdateEvent(
  state: UpdateStatus,
  event: UpdaterEvent,
  policy: UpdaterPolicy,
): UpdateStatus {
  switch (event.type) {
    case 'checking':
      // Never hide an update that is already downloaded behind a later check.
      return state.state === 'ready' || state.state === 'download-link'
        ? state
        : { state: 'checking' };
    case 'available':
      if (!policy.canInstall) {
        return { state: 'download-link', version: event.version, url: policy.downloadUrl };
      }
      return { state: 'available', version: event.version };
    case 'not-available':
      return state.state === 'ready' || state.state === 'download-link' ? state : { state: 'idle' };
    case 'progress': {
      const version =
        state.state === 'available' || state.state === 'downloading' ? state.version : '';
      return { state: 'downloading', version, percent: Math.max(0, Math.min(100, event.percent)) };
    }
    case 'downloaded':
      return { state: 'ready', version: event.version };
    case 'error':
      // An update already downloaded stays usable; otherwise report and let the next check retry.
      return state.state === 'ready' || state.state === 'download-link'
        ? state
        : { state: 'error', message: event.message };
  }
}

/** The subset of electron-updater's AppUpdater this file uses, so tests can pass a fake. */
export interface AppUpdaterLike {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  on(event: 'checking-for-update', listener: () => void): unknown;
  on(event: 'update-available', listener: (info: { version: string }) => void): unknown;
  on(event: 'update-not-available', listener: () => void): unknown;
  on(event: 'download-progress', listener: (progress: { percent: number }) => void): unknown;
  on(event: 'update-downloaded', listener: (info: { version: string }) => void): unknown;
  on(event: 'error', listener: (error: Error) => void): unknown;
  checkForUpdates(): Promise<unknown>;
  quitAndInstall(): void;
}

export interface UpdaterHandle {
  readonly status: UpdateStatus;
  onStatus(listener: (status: UpdateStatus) => void): () => void;
  check(): void;
  install(): void;
  stop(): void;
}

export function startUpdater(
  updater: AppUpdaterLike,
  policy: UpdaterPolicy,
  options: {
    intervalMs?: number;
    setInterval?: typeof setInterval;
    clearInterval?: typeof clearInterval;
  } = {},
): UpdaterHandle {
  const listeners = new Set<(status: UpdateStatus) => void>();
  let status: UpdateStatus = { state: 'idle' };
  const apply = (event: UpdaterEvent) => {
    const next = reduceUpdateEvent(status, event, policy);
    if (next === status) return;
    status = next;
    for (const listener of listeners) listener(status);
  };

  updater.autoDownload = policy.canInstall;
  updater.autoInstallOnAppQuit = policy.canInstall;
  updater.on('checking-for-update', () => apply({ type: 'checking' }));
  updater.on('update-available', (info) => apply({ type: 'available', version: info.version }));
  updater.on('update-not-available', () => apply({ type: 'not-available' }));
  updater.on('download-progress', (p) => apply({ type: 'progress', percent: p.percent }));
  updater.on('update-downloaded', (info) => apply({ type: 'downloaded', version: info.version }));
  updater.on('error', (error) => apply({ type: 'error', message: error.message }));

  const check = () => {
    updater.checkForUpdates().catch((error: unknown) => {
      apply({ type: 'error', message: error instanceof Error ? error.message : String(error) });
    });
  };
  const timer = (options.setInterval ?? setInterval)(
    check,
    options.intervalMs ?? CHECK_INTERVAL_MS,
  );

  return {
    get status() {
      return status;
    },
    onStatus(listener) {
      listeners.add(listener);
      listener(status);
      return () => listeners.delete(listener);
    },
    check,
    install() {
      if (status.state === 'ready') updater.quitAndInstall();
    },
    stop() {
      (options.clearInterval ?? clearInterval)(timer);
      listeners.clear();
    },
  };
}
