/** The print service of this app, wired to Windows and Electron, and its checked IPC handlers. */
import * as path from 'node:path';
import { app, type IpcMain } from 'electron';
import type { PrintDocumentType, PrintRequest } from '@inventory-platform/device';
import { IPC } from '../../shared/bridge.types';
import { isRequest } from './payload';
import { createPrintService } from './service';
import { sendToPrinter } from './send';
import { DOCUMENT_TYPES, isSelection, readSettings, saveSelection } from './settings';
import { readPrinters, readPrinterState } from './status';
import { queryPrinters, queryPrinterState } from './windows';

const SEND_LIMIT_MS = 60_000;

export function registerPrinting(ipcMain: Pick<IpcMain, 'handle'>) {
  const file = path.join(app.getPath('userData'), 'printers.json');
  const pagePath = path.join(app.getAppPath(), 'dist', 'print-page', 'index.html');
  const printers = async () => readPrinters(await queryPrinters());
  const service = createPrintService({
    printers,
    saved: () => readSettings(file),
    state: async (printer) => readPrinterState(await queryPrinterState(printer)),
    send: (printer, request) =>
      sendToPrinter(printer, request, { pagePath, tempDir: app.getPath('temp') }),
    wait: () => new Promise((resolve) => setTimeout(resolve, 500)),
    timeoutMs: SEND_LIMIT_MS,
  });

  // Starts PowerShell now, so the first print does not wait for it.
  if (process.platform === 'win32') void queryPrinters();

  ipcMain.handle(IPC.printJob, (_event, payload: unknown) => {
    if (!isRequest(payload)) throw new Error('Not a print request');
    return service.print(payload as PrintRequest);
  });
  ipcMain.handle(IPC.printPrinters, () => printers());
  ipcMain.handle(IPC.printSettings, () => readSettings(file));
  ipcMain.handle(IPC.printSave, (_event, type: unknown, selection: unknown) => {
    const known = DOCUMENT_TYPES.includes(type as PrintDocumentType);
    if (!known || !(selection === null || isSelection(selection))) {
      throw new Error('Not a printer choice');
    }
    return saveSelection(file, type as PrintDocumentType, selection);
  });

  return service;
}
