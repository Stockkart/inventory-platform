import { describe, expect, it, vi } from 'vitest';
import type { UpdateStatus } from '@inventory-platform/device';
import {
  type AppUpdaterLike,
  reduceUpdateEvent,
  startUpdater,
  type UpdaterPolicy,
} from './updater';

const windows: UpdaterPolicy = { canInstall: true, downloadUrl: 'https://example.test/releases' };
const macUnsigned: UpdaterPolicy = {
  canInstall: false,
  downloadUrl: 'https://example.test/releases',
};
const idle: UpdateStatus = { state: 'idle' };

describe('reduceUpdateEvent', () => {
  it('walks idle → checking → available → downloading → ready when the app can install', () => {
    let s = reduceUpdateEvent(idle, { type: 'checking' }, windows);
    expect(s).toEqual({ state: 'checking' });
    s = reduceUpdateEvent(s, { type: 'available', version: '1.2.0' }, windows);
    expect(s).toEqual({ state: 'available', version: '1.2.0' });
    s = reduceUpdateEvent(s, { type: 'progress', percent: 42.5 }, windows);
    expect(s).toEqual({ state: 'downloading', version: '1.2.0', percent: 42.5 });
    s = reduceUpdateEvent(s, { type: 'downloaded', version: '1.2.0' }, windows);
    expect(s).toEqual({ state: 'ready', version: '1.2.0' });
  });

  it('sends unsigned Mac builds to the download page instead of downloading', () => {
    const s = reduceUpdateEvent(
      { state: 'checking' },
      { type: 'available', version: '1.2.0' },
      macUnsigned,
    );
    expect(s).toEqual({ state: 'download-link', version: '1.2.0', url: macUnsigned.downloadUrl });
  });

  it('goes back to idle when nothing is newer', () => {
    expect(reduceUpdateEvent({ state: 'checking' }, { type: 'not-available' }, windows)).toEqual(
      idle,
    );
  });

  it('keeps a ready update through later checks, "not available" answers and errors', () => {
    const ready: UpdateStatus = { state: 'ready', version: '1.2.0' };
    expect(reduceUpdateEvent(ready, { type: 'checking' }, windows)).toBe(ready);
    expect(reduceUpdateEvent(ready, { type: 'not-available' }, windows)).toBe(ready);
    expect(reduceUpdateEvent(ready, { type: 'error', message: 'offline' }, windows)).toBe(ready);
    const link: UpdateStatus = { state: 'download-link', version: '1.2.0', url: 'https://x' };
    expect(reduceUpdateEvent(link, { type: 'checking' }, macUnsigned)).toBe(link);
  });

  it('reports an error only when nothing is ready, and clamps progress', () => {
    expect(
      reduceUpdateEvent({ state: 'checking' }, { type: 'error', message: 'offline' }, windows),
    ).toEqual({
      state: 'error',
      message: 'offline',
    });
    expect(reduceUpdateEvent(idle, { type: 'progress', percent: 140 }, windows)).toMatchObject({
      percent: 100,
    });
  });
});

function fakeUpdater() {
  const handlers: Record<string, (arg?: unknown) => void> = {};
  const updater: AppUpdaterLike = {
    autoDownload: true,
    autoInstallOnAppQuit: true,
    on(event: string, listener: (arg?: never) => void) {
      handlers[event] = listener as (arg?: unknown) => void;
      return updater;
    },
    checkForUpdates: vi.fn(() => Promise.resolve()),
    quitAndInstall: vi.fn(),
  };
  return { updater, emit: (event: string, arg?: unknown) => handlers[event]?.(arg) };
}

describe('startUpdater', () => {
  it('notifies subscribers with the current status first, then on every change', () => {
    vi.useFakeTimers();
    const { updater, emit } = fakeUpdater();
    const handle = startUpdater(updater, windows, { intervalMs: 1000 });
    const seen: UpdateStatus[] = [];
    handle.onStatus((s) => seen.push(s));
    emit('checking-for-update');
    emit('update-available', { version: '2.0.0' });
    emit('update-downloaded', { version: '2.0.0' });
    expect(seen.map((s) => s.state)).toEqual(['idle', 'checking', 'available', 'ready']);

    handle.install();
    expect(updater.quitAndInstall).toHaveBeenCalledTimes(1);
    handle.stop();
    vi.useRealTimers();
  });

  it('checks on the interval and refuses to install before a download is ready', () => {
    vi.useFakeTimers();
    const { updater } = fakeUpdater();
    const handle = startUpdater(updater, windows, { intervalMs: 1000 });
    handle.install();
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(3);
    handle.stop();
    vi.advanceTimersByTime(3000);
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('turns off automatic download and install for unsigned Mac builds', () => {
    const { updater, emit } = fakeUpdater();
    const handle = startUpdater(updater, macUnsigned, { intervalMs: 1_000_000 });
    expect(updater.autoDownload).toBe(false);
    expect(updater.autoInstallOnAppQuit).toBe(false);
    emit('update-available', { version: '2.0.0' });
    expect(handle.status).toEqual({
      state: 'download-link',
      version: '2.0.0',
      url: macUnsigned.downloadUrl,
    });
    handle.stop();
  });
});
