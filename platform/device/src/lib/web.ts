import type { Device } from './device';
import { BROWSER_RESERVED_KEYS, isReservedKey } from './keys';

/**
 * What a browser tab can do. Used automatically when no host installs anything else and no
 * desktop bridge is on the page (see `detectHostDevice`).
 */
export function createWebDevice(): Device {
  return {
    host: 'web',
    version: import.meta.env.VITE_BUILD_SHA || 'local',
    canCapture: (key) => !isReservedKey(key, BROWSER_RESERVED_KEYS),
    externalSignIn: true,
  };
}
