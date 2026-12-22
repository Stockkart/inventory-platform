/** Path of the public ordering page (`routes/table-order.tsx`); short, so the QR stays simple to scan. */
export const TABLE_ORDER_PATH = '/t/';

/** The address a table's QR opens: this app's own origin plus the table's secret token. */
export function tableOrderUrl(origin: string, qrToken: string): string {
  return `${origin.replace(/\/+$/, '')}${TABLE_ORDER_PATH}${encodeURIComponent(qrToken)}`;
}
