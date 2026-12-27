/**
 * Prints one document from a hidden window that is destroyed afterwards. The window has no preload
 * and no network; a document sent as HTML also runs no scripts.
 */
import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { BrowserWindow } from 'electron';
import type { PrintPageMm, PrintRequest } from '@inventory-platform/device';

const PARTITION = 'print';

export async function sendToPrinter(
  printer: string,
  { content, title }: PrintRequest,
  { pagePath, tempDir }: { pagePath: string; tempDir: string },
): Promise<void> {
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      partition: PARTITION,
      javascript: content.kind === 'pdf',
      backgroundThrottling: false,
    },
  });
  win.webContents.session.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_details, respond) => respond({ cancel: true }),
  );
  let file: string | undefined;
  try {
    let page: PrintPageMm;
    if (content.kind === 'pdf') {
      await win.loadFile(pagePath);
      const base64 = Buffer.from(content.bytes).toString('base64');
      page = (await win.webContents.executeJavaScript(
        `window.showPdf(${JSON.stringify(base64)})`,
      )) as PrintPageMm;
    } else {
      // A file, not a data: URL, which has a size limit a long label run passes.
      file = path.join(tempDir, `print-${randomUUID()}.html`);
      await writeFile(file, content.html);
      await win.loadFile(file);
      page = content.page;
    }
    // Windows names the job after the page title.
    win.webContents.on('page-title-updated', (event) => event.preventDefault());
    win.setTitle(title);
    if (content.kind === 'pdf') {
      await win.webContents.executeJavaScript(`document.title = ${JSON.stringify(title)}`);
    }
    await new Promise<void>((resolve, reject) => {
      win.webContents.print(
        {
          silent: true,
          deviceName: printer,
          printBackground: true,
          margins: { marginType: 'none' },
          scaleFactor: 100,
          pageSize: {
            width: Math.round(page.widthMm * 1000),
            height: Math.round(page.heightMm * 1000),
          },
        },
        (success, reason) => (success ? resolve() : reject(new Error(reason))),
      );
    });
  } finally {
    if (!win.isDestroyed()) win.destroy();
    if (file) await rm(file, { force: true });
  }
}
