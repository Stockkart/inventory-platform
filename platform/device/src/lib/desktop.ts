import type { StockkartDeviceBridge } from './bridge';
import { SHELL_RESERVED_KEYS } from './bridge';
import { type Device, type DeviceUpdates, registerWebFallback } from './device';
import { isReservedKey } from './keys';
import type { DevicePrinting } from './printing';
import { createWebDevice } from './web';

const isFunction = (value: unknown): value is (...args: never[]) => unknown =>
  typeof value === 'function';

function updatesOf(bridge: Partial<StockkartDeviceBridge>): DeviceUpdates | undefined {
  const { onUpdateStatus, checkForUpdates, installUpdate, openUpdateDownload } = bridge;
  if (
    !isFunction(onUpdateStatus) ||
    !isFunction(checkForUpdates) ||
    !isFunction(installUpdate) ||
    !isFunction(openUpdateDownload)
  ) {
    return undefined;
  }
  return {
    onStatus: (callback) => onUpdateStatus(callback),
    check: () => checkForUpdates(),
    install: () => installUpdate(),
    openDownload: () => openUpdateDownload(),
  };
}

function printingOf(bridge: Partial<StockkartDeviceBridge>): DevicePrinting | undefined {
  const printing: Partial<DevicePrinting> | undefined = bridge.printing;
  if (
    !printing ||
    !isFunction(printing.print) ||
    !isFunction(printing.printers) ||
    !isFunction(printing.settings) ||
    !isFunction(printing.save)
  ) {
    return undefined;
  }
  return printing as DevicePrinting;
}

/**
 * The desktop host as the shared code sees it. Everything goes through the preload bridge; this
 * only adapts its shape to the `Device` interface. A bridge from an older or newer shell may miss
 * a member: that feature is then off, as on the web (desktop-live-screens L8).
 */
export function createDesktopDevice(bridge: Partial<StockkartDeviceBridge>): Device {
  let version = createWebDevice().version;
  if (isFunction(bridge.getInfo)) {
    void Promise.resolve(bridge.getInfo())
      .then((info) => {
        if (info && typeof info.version === 'string') version = info.version;
      })
      .catch(() => {
        // keep the build sha
      });
  }
  const updates = updatesOf(bridge);
  const printing = printingOf(bridge);

  return {
    host: 'desktop',
    get version() {
      return version;
    },
    // The shell owns a few keys (reload, full screen, devtools, the dead tab chords); every other
    // key reaches the page, including the F-keys and Ctrl+P that a browser would keep.
    canCapture: (key) => !isReservedKey(key, SHELL_RESERVED_KEYS),
    // Google refuses sign-in inside embedded windows.
    externalSignIn: false,
    ...(updates ? { updates } : {}),
    ...(printing ? { printing } : {}),
  };
}

type BridgeHolder = { stockkartDevice?: unknown };

const currentWindow = (): BridgeHolder | undefined =>
  typeof window === 'undefined' ? undefined : window;

/**
 * The bridge the desktop shell exposed on this page, or undefined in a browser, on the server, or
 * on any page the shell does not trust (its preload exposes nothing there).
 */
export function readDesktopBridge(
  win: BridgeHolder | undefined = currentWindow(),
): Partial<StockkartDeviceBridge> | undefined {
  const bridge = win?.stockkartDevice;
  return typeof bridge === 'object' && bridge !== null
    ? (bridge as Partial<StockkartDeviceBridge>)
    : undefined;
}

/**
 * The Device for wherever this code runs: the desktop shell when its bridge is on the page,
 * otherwise a browser (and the server render, which has no window). One website build serves
 * both hosts (desktop-live-screens L5).
 */
export function detectHostDevice(win: BridgeHolder | undefined = currentWindow()): Device {
  const bridge = readDesktopBridge(win);
  return bridge ? createDesktopDevice(bridge) : createWebDevice();
}

registerWebFallback(() => detectHostDevice());
