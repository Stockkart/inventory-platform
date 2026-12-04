export {
  getDevice,
  installDevice,
  resetDeviceForTests,
  type Device,
  type DeviceHost,
  type DeviceUpdates,
  type KeyName,
  type UpdateStatus,
} from './lib/device';
export { BROWSER_RESERVED_KEYS, isReservedKey, normalizeKeyName } from './lib/keys';
export { createWebDevice } from './lib/web';
