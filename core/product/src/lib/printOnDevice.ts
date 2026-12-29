/**
 * Printing through the host (desktop app): sends the document, asks for a printer the first time,
 * and words the result. Callers use it only when `canPrintOnDevice()`; browsers keep their flow.
 */
import { getDevice, type PrintPageMm, type PrintRequest } from '@inventory-platform/device';
import { useNotify, usePrintPromptStore } from '@inventory-platform/session';

export function canPrintOnDevice(): boolean {
  return Boolean(getDevice().printing);
}

/** Nothing reached the printer, so printing again cannot make a second copy. */
export class NotPrintedError extends Error {}

/** Resolves only when Windows took the job; rejects with the message to show otherwise. */
export async function printOnDevice(request: PrintRequest): Promise<void> {
  const printing = getDevice().printing;
  if (!printing) throw new Error('This device cannot print directly');

  let outcome = await printing.print(request);
  if (outcome.status === 'needs-printer') {
    const { reason, saved } = outcome;
    const selection = await usePrintPromptStore
      .getState()
      .ask({ type: request.type, reason, saved });
    if (!selection) throw new NotPrintedError('Not printed: no printer was chosen.');
    await printing.save(request.type, selection);
    outcome = await printing.print(request);
  }

  switch (outcome.status) {
    case 'sent':
      useNotify.success(`Sent to ${outcome.printer}`);
      return;
    case 'waiting':
      throw new Error(
        `Waiting in Windows. It will print when ${outcome.printer} is back; do not print it again.`,
      );
    case 'unknown':
      throw new Error(`${outcome.printer} did not answer. Check the paper before printing again.`);
    case 'not-sent':
      throw new NotPrintedError(outcome.reason);
    default:
      throw new NotPrintedError('Not printed: no usable printer. Choose one in Profile, Printers.');
  }
}

export async function printPdfOnDevice(
  type: PrintRequest['type'],
  blob: Blob,
  title: string,
): Promise<void> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  await printOnDevice({ type, title, content: { kind: 'pdf', bytes } });
}

/**
 * For the buttons that build their own page (labels, sheets, table QRs). Their callers do not wait,
 * so a failure is shown here.
 */
export function printHtmlOnDevice(
  type: PrintRequest['type'],
  html: string,
  title: string,
  page: PrintPageMm = { widthMm: 210, heightMm: 297 },
): void {
  printOnDevice({ type, title, content: { kind: 'html', html, page } }).catch((error: unknown) =>
    useNotify.error(error instanceof Error ? error.message : String(error)),
  );
}
