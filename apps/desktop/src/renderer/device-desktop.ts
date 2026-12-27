import { type Device, isReservedKey, type UpdateStatus } from '@inventory-platform/device';
import type { StockkartDeviceBridge } from '../shared/bridge.types';
import { SHELL_RESERVED_KEYS } from '../shared/shellKeys';

/**
 * The desktop host as the shared code sees it. Everything goes through the preload bridge; this
 * file only adapts its shape to the `Device` interface.
 */
export function createDesktopDevice(
  bridge: StockkartDeviceBridge | undefined = window.stockkartDevice,
): Device {
  if (!bridge) {
    throw new Error('window.stockkartDevice is missing: the preload script did not run');
  }
  let version = import.meta.env.VITE_BUILD_SHA || 'local';
  void bridge.getInfo().then((info) => {
    version = info.version;
  });

  const updates = {
    onStatus(callback: (status: UpdateStatus) => void) {
      return bridge.onUpdateStatus(callback);
    },
    check: () => bridge.checkForUpdates(),
    install: () => bridge.installUpdate(),
    openDownload: () => bridge.openUpdateDownload(),
  };

  return {
    host: 'desktop',
    get version() {
      return version;
    },
    // The shell owns a few keys (reload, full screen, devtools, the dead tab chords); every other
    // key reaches the page, including the F-keys and Ctrl+P that a browser would keep.
    canCapture: (key) => !isReservedKey(key, SHELL_RESERVED_KEYS),
    externalSignIn: false,
    updates,
    printing: bridge.printing,
  };
}
