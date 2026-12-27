import {
  canPrintOnDevice,
  openPdfPreview,
  printPdfOnDevice,
  sharePdf,
} from '@inventory-platform/product/print';
import { cafeKotApi } from '../api/cafe-kot.api';

export type PrintHandoff = (blob: Blob, fileName: string) => void | Promise<void>;

/**
 * Hands a ticket to the printer the same way every other document in this app is printed.
 *
 * This is `sharePdf` from the invoice path (`core/product/src/lib/printDocument.ts`),
 * not a second mechanism: the server renders the thermal PDF, then on Grid the browser opens
 * it and the operator prints from the viewer (download fallback when a popup blocker refuses
 * the tab), and on Cards the phone's share sheet opens. A closed share sheet is not a failure:
 * the order was already sent to the kitchen before this runs and stays sent.
 * A share that needs a fresh tap (the tap expired while the order was sent) is not retried:
 * the ticket opens in a browser tab instead, where the operator can print or share it, so the
 * kitchen slip is never lost and Retry never loops on an expired tap.
 *
 * It deliberately does not force `window.print()`. A kitchen ticket that opens a dialog by
 * itself behaves unlike the invoice beside it, and on a counter with one browser and two
 * printers it fires at whichever happens to be default rather than the kitchen roll.
 */
export const openForPrinting: PrintHandoff = async (blob, fileName) => {
  // The desktop app sends straight to the kitchen printer; a rejection marks the ticket FAILED.
  if (canPrintOnDevice()) return printPdfOnDevice('kitchen', blob, fileName);
  const result = await sharePdf(blob, fileName);
  if (result.status === 'needs-tap') openPdfPreview(blob, fileName);
};

/**
 * Fetch one ticket and hand it to the printer.
 *
 * Rejecting is meaningful: the caller marks that ticket FAILED and offers Retry. Retry
 * calls this function again. It never calls /reprint — the ticket has never printed, and
 * a slip stamped REPRINT for food the kitchen has not seen reads as a duplicate.
 */
export async function printKot(
  kotId: string,
  handoff: PrintHandoff = openForPrinting,
): Promise<void> {
  const blob = await cafeKotApi.getKotPdf(kotId);
  await handoff(blob, `kot_${kotId}.pdf`);
}
