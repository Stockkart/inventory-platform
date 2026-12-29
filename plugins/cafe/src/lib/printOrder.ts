import { cartApi } from '@inventory-platform/product';
import { canPrintOnDevice, printPdfOnDevice } from '@inventory-platform/product/print';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import { openForPrinting } from './printKot';

function pdfBlob(base64: string): Blob {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * A sent table order on paper: its kitchen tickets, then its own bill. The browser gets one PDF.
 * The desktop printer takes one paper length per job, so there each document is its own job, on
 * the same printer.
 */
export async function printOrder(orderId: string, orderNo: number, bill = true): Promise<void> {
  if (!canPrintOnDevice()) {
    await openForPrinting(
      await cafeTableOrdersApi.printPdf(orderId, bill),
      `order_${orderNo}.pdf`,
    );
    return;
  }
  const parts = await cafeTableOrdersApi.printParts(orderId, bill);
  for (const [index, part] of parts.entries()) {
    await printPdfOnDevice('kitchen', pdfBlob(part), `order_${orderNo}_${index + 1}.pdf`);
  }
}

/** The bill again, in the shop's usual layout. */
export async function reprintBill(purchaseId: string): Promise<void> {
  const blob = await cartApi.getInvoicePdf(purchaseId);
  const fileName = `bill_${purchaseId}.pdf`;
  if (canPrintOnDevice()) await printPdfOnDevice('bill', blob, fileName);
  else await openForPrinting(blob, fileName);
}
