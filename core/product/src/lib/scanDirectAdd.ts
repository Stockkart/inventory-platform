import type { InventoryItem } from '@inventory-platform/product/types';

/** EAN-8 and longer: a barcode scanner typed this, not a person searching by name. */
const BARCODE_PATTERN = /^\d{8,}$/;

export function looksLikeBarcode(query: string): boolean {
  return BARCODE_PATTERN.test(query.trim());
}

/**
 * The one product a barcode scan should put straight in the cart, or null when the search must
 * stay a choice: the text is not a barcode, several products matched, or the single match does
 * not carry that exact barcode (a pattern search can match digits inside a name or an HSN).
 */
export function pickDirectAddMatch(
  query: string,
  results: readonly InventoryItem[],
  totalItems: number = results.length,
): InventoryItem | null {
  const code = query.trim();
  if (!looksLikeBarcode(code)) return null;
  if (results.length !== 1 || totalItems !== 1) return null;
  const only = results[0];
  return only.barcode?.trim() === code ? only : null;
}
