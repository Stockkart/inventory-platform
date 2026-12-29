import { cartApi } from '@inventory-platform/product';
import {
  canPrintOnDevice,
  NotPrintedError,
  printPdfOnDevice,
} from '@inventory-platform/product/print';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import { openForPrinting } from './printKot';

function pdfBlob(base64: string): Blob {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: 'application/pdf' });
}

export interface PrintOrderOptions {
  /** Add the order's own bill. */
  bill?: boolean;
  /** True stamps REPRINT, false does not; left out, the server decides. */
  reprint?: boolean;
}

/**
 * A sent table order on paper: its kitchen tickets, then its own bill. The browser gets one PDF.
 * The desktop printer takes one paper length per job, so there each document is its own job, on
 * the same printer. Rejects with `NotPrintedError` only when nothing at all reached the printer.
 */
export async function printOrder(
  orderId: string,
  orderNo: number,
  { bill = true, reprint }: PrintOrderOptions = {},
): Promise<void> {
  if (!canPrintOnDevice()) {
    await openForPrinting(
      await cafeTableOrdersApi.printPdf(orderId, bill, reprint),
      `order_${orderNo}.pdf`,
    );
    return;
  }
  const parts = await cafeTableOrdersApi.printParts(orderId, bill, reprint);
  for (const [index, part] of parts.entries()) {
    try {
      await printPdfOnDevice('kitchen', pdfBlob(part), `order_${orderNo}_${index + 1}.pdf`);
    } catch (error) {
      // An earlier document is on paper, so a second print is a reprint.
      if (index > 0 && error instanceof NotPrintedError) throw new Error(error.message);
      throw error;
    }
  }
}

/** The bill again, in the shop's usual layout. */
export async function reprintBill(purchaseId: string): Promise<void> {
  const blob = await cartApi.getInvoicePdf(purchaseId);
  const fileName = `bill_${purchaseId}.pdf`;
  if (canPrintOnDevice()) await printPdfOnDevice('bill', blob, fileName);
  else await openForPrinting(blob, fileName);
}
