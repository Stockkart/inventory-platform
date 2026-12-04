import { type Device, registerWebFallback } from './device';
import { BROWSER_RESERVED_KEYS, isReservedKey } from './keys';

/** What a browser tab can do. Installed automatically when no host installs anything else. */
export function createWebDevice(): Device {
  return {
    host: 'web',
    version: import.meta.env.VITE_BUILD_SHA || 'local',
    canCapture: (key) => !isReservedKey(key, BROWSER_RESERVED_KEYS),
    externalSignIn: true,
  };
}

registerWebFallback(createWebDevice);
