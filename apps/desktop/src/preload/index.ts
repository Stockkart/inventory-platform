/**
 * Runs in the page's process before any page script, with the renderer sandboxed and Node
 * integration off. On the trusted website's top frame only, it exposes `window.stockkartDevice`
 * with exactly the functions in `StockkartDeviceBridge` and nothing else: never `ipcRenderer`
 * itself, never a generic "send any channel" function. Any other page (another site, the offline
 * page) gets nothing; subframes never run this script (no nodeIntegrationInSubFrames). The main
 * process checks the sender of every message again (ipc.ts `guardIpc`), so this is the first of
 * two locks (desktop-live-screens L2).
 */
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  BRIDGE_KEYS,
  IPC,
  IPC_EVENTS,
  type MenuKey,
  type StockkartDeviceBridge,
  type UpdateStatus,
} from '../shared/bridge.types';

declare const __WEB_ORIGIN__: string;

function exposeBridge() {
  const bridge: StockkartDeviceBridge = {
    getInfo: () => ipcRenderer.invoke(IPC.appGetInfo),
    onUpdateStatus(callback) {
      const listener = (_event: IpcRendererEvent, status: UpdateStatus) => callback(status);
      ipcRenderer.on(IPC_EVENTS.updateStatus, listener);
      // Ask for the current status so the subscriber starts in the right state.
      ipcRenderer.send(IPC.updateCheck, { statusOnly: true });
      return () => ipcRenderer.removeListener(IPC_EVENTS.updateStatus, listener);
    },
    checkForUpdates: () => ipcRenderer.send(IPC.updateCheck, { statusOnly: false }),
    installUpdate: () => ipcRenderer.send(IPC.updateInstall),
    openUpdateDownload: () => ipcRenderer.send(IPC.updateOpenDownload),
  };

  if (process.platform === 'win32') {
    bridge.printing = {
      print: (request) => ipcRenderer.invoke(IPC.printJob, request),
      printers: () => ipcRenderer.invoke(IPC.printPrinters),
      settings: () => ipcRenderer.invoke(IPC.printSettings),
      save: (type, selection) => ipcRenderer.invoke(IPC.printSave, type, selection),
    };
  }

  // Guard against the bridge and its type drifting apart: every declared key must be implemented.
  for (const key of BRIDGE_KEYS) {
    if (typeof bridge[key] !== 'function') {
      throw new Error(`preload: bridge is missing ${String(key)}`);
    }
  }

  contextBridge.exposeInMainWorld('stockkartDevice', bridge);

  // Native menu items (View → Quick navigation, …) act by replaying the shortcut the page already
  // handles, so there is one handler per action, in the shared DashboardLayout, not a second one
  // here. The event is dispatched on the focused element and bubbles to document and window.
  ipcRenderer.on(IPC_EVENTS.menuKey, (_event, menuKey: MenuKey) => {
    const isMac = navigator.platform.toUpperCase().includes('MAC');
    const event = new KeyboardEvent('keydown', {
      key: menuKey.key,
      ctrlKey: Boolean(menuKey.ctrlOrCmd) && !isMac,
      metaKey: Boolean(menuKey.ctrlOrCmd) && isMac,
      altKey: Boolean(menuKey.alt),
      shiftKey: Boolean(menuKey.shift),
      bubbles: true,
      cancelable: true,
    });
    (document.activeElement ?? document.body).dispatchEvent(event);
  });
}

if (window.top === window && window.location.origin === __WEB_ORIGIN__) {
  exposeBridge();
}
