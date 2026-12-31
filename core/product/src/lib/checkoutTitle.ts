/** "Invoice #A12 · Token #9"; a bill with no invoice number yet is "Token #9" or "Bill" (cafe-dine-in-ux D1). */
export function checkoutTitle(
  invoiceNo: string | null | undefined,
  tokenNo: number | string | null | undefined,
): string {
  const invoice = invoiceNo ? `Invoice #${invoiceNo}` : '';
  const token = tokenNo != null ? `Token #${tokenNo}` : '';
  return [invoice, token].filter(Boolean).join(' · ') || 'Bill';
}
