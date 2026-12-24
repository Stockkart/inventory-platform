/** `Loss 300 g`, `Found extra 2 pcs` or `No gap`, from the API's signed loss (negative = extra). */
export function lossLabel(loss: number, unit: string): string {
  if (loss > 0) return `Loss ${loss} ${unit}`;
  if (loss < 0) return `Found extra ${-loss} ${unit}`;
  return 'No gap';
}

/** A count's time as the shop reads it, e.g. `24 Dec 2026, 3:30 pm`. */
export function formatCountDate(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

/** A typed amount the API can read: digits only (0 included); blank is not an amount. */
export function isWholeNumber(text: string): boolean {
  return /^\d+$/.test(text.trim());
}
