/**
 * Prints one document from a hidden window that is destroyed afterwards. The window has no preload
 * and no network; a document sent as HTML also runs no scripts. Opening the window and loading the
 * PDF reader is slow on a shop PC, so the window of the next PDF is opened ahead of time.
 */
import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { BrowserWindow } from 'electron';
import type { PrintPageMm, PrintRequest } from '@inventory-platform/device';

const PARTITION = 'print';

/** Runs one step of a print and notes how long it took. */
export type Timed = <T>(step: string, run: () => Promise<T>) => Promise<T>;

interface PrintWindow {
  win: BrowserWindow;
  loaded: Promise<void>;
}

function openWindow(javascript: boolean): BrowserWindow {
  const win = new BrowserWindow({
    show: false,
    webPreferences: { partition: PARTITION, javascript, backgroundThrottling: false },
  });
  win.webContents.session.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_details, respond) => respond({ cancel: true }),
  );
  return win;
}

export function createSender({
  pagePath,
  tempDir,
  timed,
}: {
  pagePath: string;
  tempDir: string;
  timed: Timed;
}) {
  let next: PrintWindow | null = null;
  let closed = false;

  const openPdfWindow = (): PrintWindow => {
    const win = openWindow(true);
    const loaded = win.loadFile(pagePath);
    // Reported to the print that uses the window.
    loaded.catch(() => undefined);
    return { win, loaded };
  };

  const takePdfWindow = (): PrintWindow => {
    const ready = next;
    next = null;
    if (ready && !ready.win.isDestroyed()) {
      if (!ready.win.webContents.isCrashed()) return ready;
      ready.win.destroy();
    }
    return openPdfWindow();
  };

  /** Opens the window of the next PDF. */
  const prepare = () => {
    if (!closed) next ??= openPdfWindow();
  };

  async function send(printer: string, request: PrintRequest): Promise<void> {
    const isPdf = request.content.kind === 'pdf';
    const { win, loaded } = isPdf
      ? takePdfWindow()
      : { win: openWindow(false), loaded: Promise.resolve() };
    try {
      await printFrom(win, loaded, printer, request, { tempDir, timed });
    } finally {
      if (!win.isDestroyed()) win.destroy();
      if (isPdf) prepare();
    }
  }

  return {
    send,
    prepare,
    /** Closes the waiting window: while it is open the app does not quit with its main window. */
    close: () => {
      closed = true;
      if (next && !next.win.isDestroyed()) next.win.destroy();
      next = null;
    },
  };
}

async function printFrom(
  win: BrowserWindow,
  loaded: Promise<void>,
  printer: string,
  { content, title }: PrintRequest,
  { tempDir, timed }: { tempDir: string; timed: Timed },
): Promise<void> {
  let file: string | undefined;
  try {
    let page: PrintPageMm;
    if (content.kind === 'pdf') {
      await timed('print window', () => loaded);
      const base64 = Buffer.from(content.bytes).toString('base64');
      page = (await timed('draw', () =>
        win.webContents.executeJavaScript(`window.showPdf(${JSON.stringify(base64)})`),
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
    await timed(
      'hand to Windows',
      () =>
        new Promise<void>((resolve, reject) => {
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
        }),
    );
  } finally {
    if (file) await rm(file, { force: true });
  }
}
