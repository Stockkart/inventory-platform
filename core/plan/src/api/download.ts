/** `StockKart-receipt-SKR-2026-27-000123.pdf`, the same name the API sends; plain when unnumbered. */
export function receiptFilename(receiptNumber: string | null | undefined): string {
  return receiptNumber
    ? `StockKart-receipt-${receiptNumber.replace(/\//g, '-')}.pdf`
    : 'StockKart-receipt.pdf';
}

/** Save a fetched file through a temporary link (the same pattern as the accounting downloads). */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
