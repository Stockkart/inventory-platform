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
export type {
  DevicePrinting,
  PrintContent,
  PrintDocumentType,
  PrinterChoice,
  PrinterSelection,
  PrintOutcome,
  PrintPageMm,
  PrintRequest,
  PrintSettings,
} from './lib/printing';
export { BROWSER_RESERVED_KEYS, isReservedKey, normalizeKeyName } from './lib/keys';
export { createWebDevice } from './lib/web';
export type { AppInfo, StockkartDeviceBridge } from './lib/bridge';
export { SHELL_RESERVED_KEYS } from './lib/bridge';
export { createDesktopDevice, detectHostDevice, readDesktopBridge } from './lib/desktop';
