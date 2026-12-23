import type { RefundItem } from '../model/types';
import { inventoryLotIdFromSellableRef } from '../model/sellable-ref';

/**
 * One row of a return request for a sold line. A line sold from stock is named by its lot; a
 * cooked dish has no lot and is named by its sellable ref.
 */
export function refundRow(lineKey: string, quantity: number): RefundItem {
  const inventoryId = inventoryLotIdFromSellableRef(lineKey);
  return inventoryId ? { inventoryId, quantity } : { sellableRef: lineKey, quantity };
}
