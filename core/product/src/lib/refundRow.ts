import type { RefundItem } from '../model/types';
import { inventoryLotIdFromSellableRef, lineSellableRef } from '../model/sellable-ref';

/**
 * One row of a return request for a sold line. A line sold from stock is named by its lot; a
 * cooked dish has no lot and is named by its sellable ref. A bill can hold two lines of one dish
 * (a table's separate QR orders), so the line's own ref rides along when it has one.
 */
export function refundRow(lineKey: string, quantity: number, lineRef?: string | null): RefundItem {
  const inventoryId = inventoryLotIdFromSellableRef(lineKey);
  const row: RefundItem = inventoryId
    ? { inventoryId, quantity }
    : { sellableRef: lineKey, quantity };
  return lineRef ? { ...row, lineRef } : row;
}

/** What tells one line of the return screen from another: its own ref, else what it sells. */
export function refundLineKey(
  line: Parameters<typeof lineSellableRef>[0] & { lineRef?: string | null },
  index: number,
): string {
  return line.lineRef?.trim() || lineSellableRef(line) || `line-${index}`;
}
