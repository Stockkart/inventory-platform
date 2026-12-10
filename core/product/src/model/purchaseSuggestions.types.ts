/** Quick choices for how long the stock should last, in days. */
export const COVER_DAY_PRESETS = [7, 15, 30, 60] as const;

/** The period the page opens with. */
export const DEFAULT_COVER_DAYS = 30;

/**
 * The range a custom period may take; the server refuses anything outside it. The maximum is the
 * number of days of past sales the suggestion is based on.
 */
export const MIN_COVER_DAYS = 1;
export const MAX_COVER_DAYS = 90;

export type PurchaseSuggestionStatus = 'OUT_OF_STOCK' | 'LOW' | 'TOO_NEW';

/** One product on the Restock page. Quantities are in `baseUnit`. */
export interface PurchaseSuggestionItem {
  productId: string;
  name: string | null;
  companyName: string | null;
  barcode: string | null;
  baseUnit: string | null;
  /** The base unit's name for the screen, e.g. "TABLETS". */
  baseUnitLabel: string | null;
  /** The pack the product is bought in, when it has one. */
  packUnit: string | null;
  /** The pack's name for the screen, e.g. "PACKS". */
  packUnitLabel: string | null;
  /** Base units in one pack, when it has one. */
  packSize: number | null;
  status: PurchaseSuggestionStatus;
  soldLast30: number;
  soldLast90: number;
  /** Base units sold per day, recent weeks counting more. */
  dailySale: number;
  /** Base units on the shelf, expired lots included. */
  stock: number;
  /** Base units that can sell before they expire. */
  usableStock: number;
  /** Whole days the usable stock lasts. */
  daysLeft: number | null;
  /** Days of the last 90 with none on the shelf; they are left out of `dailySale`. */
  outOfStockDays: number;
  /** Base units to buy; null when the product is too new for a number. */
  suggestedQuantity: number | null;
  /** Packs to buy, rounded up; null without a pack size or a quantity. */
  suggestedPacks: number | null;
  /** Who the product was last bought from; null when not known. */
  vendorId: string | null;
  vendorName: string | null;
  /** What one pack (or one base unit, without packs) cost on the last purchase. */
  unitCost: number | null;
  /** `unitCost` times the packs (or units) to buy. */
  estimatedCost: number | null;
  /**
   * How much faster (positive) or slower the product sold in the last 30 days than in the 30
   * before, in percent; null when there is too little to compare.
   */
  trendPercent: number | null;
  /** Base units sold in each of the last 13 weeks, oldest first. */
  weeklySales: number[];
  /** The lots that hold stock, earliest expiry first. */
  lots: PurchaseSuggestionLot[];
}

/** One lot of a product that holds stock. */
export interface PurchaseSuggestionLot {
  batchNo: string | null;
  /** Base units on the shelf. */
  quantity: number;
  /** ISO date-time; null when the lot does not expire. */
  expiryDate: string | null;
  receivedAt: string | null;
}

export interface PurchaseSuggestionsResponse {
  coverDays: number;
  /** Extra days of stock added on top of the period as a margin. */
  safetyDays: number;
  /** Days of past sales the daily sale is based on. */
  lookbackDays: number;
  /** Totals over every product, before the server's row limit. */
  counts: { toBuy: number; outOfStock: number; tooNew: number };
  items: PurchaseSuggestionItem[];
}
