import {
  MAX_COVER_DAYS,
  MIN_COVER_DAYS,
  type PurchaseSuggestionItem,
  type PurchaseSuggestionsResponse,
} from '../model/purchaseSuggestions.types';

/** The lists the Restock page can show. */
export type BuyTab = 'toBuy' | 'outOfStock' | 'tooNew';

const NUMBER = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

/** A quantity for the screen: Indian digit grouping, one decimal at most. */
export function formatQuantity(value: number): string {
  return NUMBER.format(value);
}

/** A unit name as the page prints it: the server's label in lower case, "tablets", "packs". */
function unitName(label: string | null, code: string | null): string {
  return (label?.trim() || code?.trim() || '').toLowerCase();
}

/**
 * The unit a product is shown in: its pack when it has a pack size, since that is how the shop
 * counts and orders it, otherwise its base unit. `size` is the base units in one of them.
 */
export function displayUnit(item: PurchaseSuggestionItem): { unit: string; size: number } {
  if (item.packSize && item.packSize > 1) {
    return { unit: unitName(item.packUnitLabel, item.packUnit) || 'packs', size: item.packSize };
  }
  return { unit: unitName(item.baseUnitLabel, item.baseUnit), size: 1 };
}

/** "247 packs", "1 pack": a plural unit name loses its "s" beside exactly one. */
function withUnit(quantity: number, unit: string): string {
  const name = quantity === 1 && /[^s]s$/.test(unit) ? unit.slice(0, -1) : unit;
  return `${formatQuantity(quantity)} ${name}`.trim();
}

/** A base-unit quantity in the product's display unit, e.g. 1200 tablets in packs of 10 → "120 packs". */
export function inDisplayUnit(baseQuantity: number, item: PurchaseSuggestionItem): string {
  const { unit, size } = displayUnit(item);
  return withUnit(baseQuantity / size, unit);
}

/** How many to buy, in the display unit (whole packs, rounded up by the server); null when too new. */
export function buyQuantity(item: PurchaseSuggestionItem): string | null {
  if (item.suggestedQuantity == null) return null;
  const { unit, size } = displayUnit(item);
  const quantity =
    size > 1 && item.suggestedPacks != null ? item.suggestedPacks : item.suggestedQuantity;
  return withUnit(quantity, unit);
}

/** The same order in base units, shown under the pack figure; null when the product has no pack. */
export function buyQuantityInBaseUnit(item: PurchaseSuggestionItem): string | null {
  const { size } = displayUnit(item);
  if (size <= 1 || item.suggestedPacks == null) return null;
  return withUnit(item.suggestedPacks * size, unitName(item.baseUnitLabel, item.baseUnit));
}

/** "10.2 packs a day". Slow sellers read better per week: "1.3 pieces a week". */
export function sellsLabel(item: PurchaseSuggestionItem): string {
  const { unit, size } = displayUnit(item);
  const perDay = item.dailySale / size;
  return perDay > 0 && perDay < 1
    ? `${withUnit(perDay * 7, unit)} a week`
    : `${withUnit(perDay, unit)} a day`;
}

/** How long the stock lasts, in words. */
export function lastsLabel(item: PurchaseSuggestionItem): string {
  if (item.usableStock <= 0) return 'Out of stock';
  if (item.daysLeft == null) return '';
  if (item.daysLeft < 1) return 'Less than a day';
  return item.daysLeft === 1 ? '1 day' : `${item.daysLeft} days`;
}

/** Stock that will expire before it can be sold, in base units. */
export function expiringUnsold(item: PurchaseSuggestionItem): number {
  return Math.max(0, item.stock - item.usableStock);
}

function inTab(item: PurchaseSuggestionItem, tab: BuyTab): boolean {
  if (tab === 'tooNew') return item.status === 'TOO_NEW';
  if (tab === 'outOfStock') return item.status === 'OUT_OF_STOCK';
  return item.status === 'OUT_OF_STOCK' || item.status === 'LOW';
}

/** The vendor filter's value for "every vendor". */
export const ALL_VENDORS = '';

/** The key of the group for products with no known vendor. */
export const NO_VENDOR = 'none';

/** The group a product belongs to: its vendor, or {@link NO_VENDOR}. */
export function vendorKey(item: PurchaseSuggestionItem): string {
  return item.vendorId ?? NO_VENDOR;
}

/**
 * Rows of one tab, of one vendor when one is chosen, whose name, company, vendor or barcode
 * contains the search text. Server order (most urgent first) is kept.
 */
export function visibleItems(
  items: PurchaseSuggestionItem[],
  tab: BuyTab,
  search: string,
  vendor: string = ALL_VENDORS,
): PurchaseSuggestionItem[] {
  const needle = search.trim().toLowerCase();
  return items.filter((item) => {
    if (!inTab(item, tab)) return false;
    if (vendor !== ALL_VENDORS && vendorKey(item) !== vendor) return false;
    if (!needle) return true;
    return [item.name, item.companyName, item.barcode, item.vendorName].some((text) =>
      text?.toLowerCase().includes(needle),
    );
  });
}

/** One vendor's part of the list. */
export interface VendorGroup {
  /** The vendor's id, or {@link NO_VENDOR}. */
  key: string;
  /** The vendor's name; "No vendor" for products never bought on a vendor's bill. */
  name: string;
  items: PurchaseSuggestionItem[];
  /** Sum of the rows' estimated cost; null when no row has one. */
  estimatedCost: number | null;
  /** Rows with a quantity to buy but no known cost, which the sum therefore leaves out. */
  uncosted: number;
}

/** Sum of the rows' estimated cost, and how many rows to buy have none. */
export function orderValue(items: PurchaseSuggestionItem[]): {
  estimatedCost: number | null;
  uncosted: number;
} {
  let total = 0;
  let costed = 0;
  let uncosted = 0;
  for (const item of items) {
    if (item.suggestedQuantity == null) continue;
    if (item.estimatedCost == null) {
      uncosted += 1;
    } else {
      total += item.estimatedCost;
      costed += 1;
    }
  }
  return { estimatedCost: costed > 0 ? Math.round(total * 100) / 100 : null, uncosted };
}

/**
 * The list cut into one group per vendor. Groups come in the order of their most urgent product
 * (the order the rows arrive in), with "No vendor" last; rows keep their order inside a group.
 */
export function groupByVendor(items: PurchaseSuggestionItem[]): VendorGroup[] {
  const groups = new Map<string, PurchaseSuggestionItem[]>();
  for (const item of items) {
    const key = vendorKey(item);
    const rows = groups.get(key);
    if (rows) rows.push(item);
    else groups.set(key, [item]);
  }
  const out: VendorGroup[] = [];
  for (const [key, rows] of groups) {
    if (key === NO_VENDOR) continue;
    out.push({
      key,
      name: rows[0].vendorName?.trim() || 'Vendor',
      items: rows,
      ...orderValue(rows),
    });
  }
  const loose = groups.get(NO_VENDOR);
  if (loose) {
    out.push({ key: NO_VENDOR, name: 'No vendor', items: loose, ...orderValue(loose) });
  }
  return out;
}

const RUPEES = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** An amount in whole rupees: an estimate does not need paise. */
export function formatRupees(amount: number): string {
  return RUPEES.format(amount);
}

/** One line of an order: the product, its maker, and how many to send. */
export interface OrderLine {
  name: string;
  companyName: string | null;
  /** In the unit the product is bought in, e.g. "247 packs". */
  quantity: string;
  /** The same in base units, e.g. "2,470 tablets"; null when the product has no pack. */
  baseQuantity: string | null;
}

/** The rows of a group that have a quantity to buy, as order lines. No cost: the vendor sets the price. */
export function orderLines(items: PurchaseSuggestionItem[]): OrderLine[] {
  const lines: OrderLine[] = [];
  for (const item of items) {
    const quantity = buyQuantity(item);
    if (!quantity) continue;
    lines.push({
      name: item.name?.trim() || 'Unnamed product',
      companyName: item.companyName?.trim() || null,
      quantity,
      baseQuantity: buyQuantityInBaseUnit(item),
    });
  }
  return lines;
}

/** An order as plain text, ready to paste into a message to the vendor. */
export function orderText(args: {
  shopName?: string | null;
  vendorName?: string | null;
  lines: OrderLine[];
}): string {
  const heading = [
    args.vendorName?.trim() ? `Order for ${args.vendorName.trim()}` : 'Order',
    args.shopName?.trim() ? `From ${args.shopName.trim()}` : null,
  ].filter(Boolean);
  const rows = args.lines.map((line, index) => {
    const maker = line.companyName ? ` (${line.companyName})` : '';
    return `${index + 1}. ${line.name}${maker} - ${line.quantity}`;
  });
  return [...heading, '', ...rows].join('\n');
}

/** "Out of stock 14 of 90 days"; null when it was never out, or only for a day. */
export function outOfStockNote(item: PurchaseSuggestionItem, lookbackDays: number): string | null {
  if (item.outOfStockDays < 2) return null;
  return `Out of stock ${item.outOfStockDays} of ${lookbackDays} days`;
}

/** How many products each tab holds, from the server's totals (not the rows it sent). */
export function tabCount(response: PurchaseSuggestionsResponse, tab: BuyTab): number {
  return response.counts[tab];
}

/**
 * What the user typed in the custom period box, as a number of days. Null unless it is a whole
 * number the server accepts, so "4.5", "0", "120" and an empty box all leave the list as it was.
 */
export function parseCoverDays(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const days = Number(trimmed);
  return days >= MIN_COVER_DAYS && days <= MAX_COVER_DAYS ? days : null;
}
