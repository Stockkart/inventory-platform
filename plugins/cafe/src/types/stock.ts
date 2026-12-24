/** All quantities here are whole numbers in the ingredient's base unit (g, ml or pcs). */

export type CafeWasteReason = 'ROTTEN' | 'SPILLED' | 'EXPIRED' | 'OTHER';

export interface RecordCafeWasteInput {
  /** Made once per form open and kept on retry, so a double tap is stored once. */
  requestId: string;
  productId: string;
  quantity: number;
  reason: CafeWasteReason;
  note?: string;
}

/** A stored throw-away. `shortfall` > 0: more was thrown away than system stock held. */
export interface CafeWaste {
  id: string;
  productId: string;
  productName: string;
  baseUnit: string;
  quantity: number;
  deducted: number;
  shortfall: number;
  reason: CafeWasteReason;
  note?: string | null;
  userId: string;
  createdAt: string;
}

export interface CafeStockSheetLine {
  productId: string;
  name: string;
  baseUnit: string;
  systemStock: number;
}

export interface CafeStockSheet {
  lines: CafeStockSheetLine[];
}

export interface SaveCafeStockCountInput {
  requestId: string;
  /** Counted lines only, each with the system stock shown when it was entered. */
  lines: { productId: string; systemAtEntry: number; counted: number }[];
}

/** `loss` < 0 is extra found; `applied` is what stock actually moved. */
export interface CafeStockCountLine {
  productId: string;
  productName: string;
  baseUnit: string;
  systemAtEntry: number;
  systemAtSave: number;
  counted: number;
  loss: number;
  applied: number;
}

export interface CafeStockCount {
  id: string;
  userId: string;
  countedAt: string;
  lines: CafeStockCountLine[];
}

/** One ingredient between two counts; `opening`/`closingCounted` are null when it was not counted then. */
export interface CafeStockReportLine {
  productId: string;
  name: string;
  baseUnit: string;
  openingCounted: number | null;
  closingCounted: number | null;
  received: number;
  recipeEstimate: number;
  thrownAway: number;
  loss: number;
}

export interface CafeStockReport {
  fromCountId: string;
  toCountId: string;
  from: string;
  to: string;
  lines: CafeStockReportLine[];
}
