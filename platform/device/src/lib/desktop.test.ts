import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StockkartDeviceBridge } from './bridge';
import { SHELL_RESERVED_KEYS } from './bridge';
import { createDesktopDevice, detectHostDevice, readDesktopBridge } from './desktop';
import { getDevice, resetDeviceForTests } from './device';
import type { DevicePrinting } from './printing';

const printing: DevicePrinting = {
  print: vi.fn(),
  printers: vi.fn(),
  settings: vi.fn(),
  save: vi.fn(),
};

function fullBridge(overrides: Partial<StockkartDeviceBridge> = {}): StockkartDeviceBridge {
  return {
    getInfo: vi.fn(async () => ({
      version: '0.3.0',
      buildSha: 'abc',
      platform: 'win32',
      isPackaged: true,
    })),
    onUpdateStatus: vi.fn(() => () => undefined),
    checkForUpdates: vi.fn(),
    installUpdate: vi.fn(),
    openUpdateDownload: vi.fn(),
    printing,
    ...overrides,
  };
}

afterEach(() => {
  resetDeviceForTests();
  vi.unstubAllGlobals();
});

describe('detectHostDevice (desktop-live-screens L5)', () => {
  it('is the web device without a window (server render) or without the bridge (browser)', () => {
    expect(detectHostDevice(undefined).host).toBe('web');
    expect(detectHostDevice({}).host).toBe('web');
    expect(detectHostDevice({}).externalSignIn).toBe(true);
    expect(detectHostDevice({ stockkartDevice: 'yes' }).host).toBe('web');
    expect(detectHostDevice({ stockkartDevice: null }).host).toBe('web');
  });

  it('is the desktop device when the shell put its bridge on the page', () => {
    const device = detectHostDevice({ stockkartDevice: fullBridge() });
    expect(device.host).toBe('desktop');
    expect(device.externalSignIn).toBe(false);
    expect(device.updates).toBeDefined();
    expect(device.printing).toBe(printing);
  });

  it('is what getDevice() returns in a page that has the bridge', () => {
    vi.stubGlobal('window', { stockkartDevice: fullBridge() });
    expect(readDesktopBridge()).toBeDefined();
    expect(getDevice().host).toBe('desktop');
  });

  it('is the web device for getDevice() in a page without the bridge', () => {
    vi.stubGlobal('window', {});
    expect(getDevice().host).toBe('web');
  });
});

describe('createDesktopDevice', () => {
  it('reports the shell version once the bridge answers', async () => {
    const device = createDesktopDevice(fullBridge());
    await Promise.resolve();
    await Promise.resolve();
    expect(device.version).toBe('0.3.0');
  });

  it('leaves the shell keys to the shell and every other key to the page', () => {
    const device = createDesktopDevice(fullBridge());
    for (const key of SHELL_RESERVED_KEYS) expect(device.canCapture(key)).toBe(false);
    for (const key of ['F2', 'F8', 'Ctrl+P', 'Ctrl+K', 'Alt+C']) {
      expect(device.canCapture(key)).toBe(true);
    }
  });

  it('passes update calls through to the bridge', () => {
    const bridge = fullBridge();
    const device = createDesktopDevice(bridge);
    const callback = vi.fn();
    device.updates?.onStatus(callback);
    device.updates?.check();
    device.updates?.install();
    device.updates?.openDownload();
    expect(bridge.onUpdateStatus).toHaveBeenCalledWith(callback);
    expect(bridge.checkForUpdates).toHaveBeenCalled();
    expect(bridge.installUpdate).toHaveBeenCalled();
    expect(bridge.openUpdateDownload).toHaveBeenCalled();
  });

  // L8: shell and website ship separately, so a member may be missing on either side.
  it('turns a feature off when the shell does not offer all of it', async () => {
    const noPrinting = createDesktopDevice(fullBridge({ printing: undefined }));
    expect(noPrinting.printing).toBeUndefined();
    expect(noPrinting.host).toBe('desktop');

    const halfPrinting = createDesktopDevice(
      fullBridge({ printing: { print: printing.print } as unknown as DevicePrinting }),
    );
    expect(halfPrinting.printing).toBeUndefined();

    const noUpdates = createDesktopDevice({ getInfo: fullBridge().getInfo });
    expect(noUpdates.updates).toBeUndefined();
    expect(noUpdates.externalSignIn).toBe(false);

    const failingInfo = createDesktopDevice(
      fullBridge({ getInfo: vi.fn(async () => Promise.reject(new Error('refused'))) }),
    );
    await Promise.resolve();
    expect(failingInfo.version).toBe('local');

    expect(createDesktopDevice({}).host).toBe('desktop');
  });
});
