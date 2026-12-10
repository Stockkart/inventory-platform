import { describe, expect, it } from 'vitest';
import type { PurchaseSuggestionItem } from '../model/purchaseSuggestions.types';
import {
  ALL_VENDORS,
  NO_VENDOR,
  buyQuantity,
  buyQuantityInBaseUnit,
  calculation,
  cover,
  expiringUnsold,
  expiryLabel,
  formatRupees,
  groupByVendor,
  inDisplayUnit,
  isExpired,
  lastsLabel,
  orderLines,
  orderText,
  orderValue,
  outOfStockNote,
  parseCoverDays,
  sellsLabel,
  trend,
  visibleItems,
  weekBars,
} from './purchaseSuggestions';

function item(overrides: Partial<PurchaseSuggestionItem> = {}): PurchaseSuggestionItem {
  return {
    productId: 'p1',
    name: 'Paracetamol 500mg',
    companyName: 'Cipla',
    barcode: '8901000000001',
    baseUnit: 'TBS',
    baseUnitLabel: 'TABLETS',
    packUnit: 'PAC',
    packUnitLabel: 'PACKS',
    packSize: 10,
    status: 'LOW',
    soldLast30: 3100,
    soldLast90: 9000,
    dailySale: 101.94,
    stock: 1200,
    usableStock: 1200,
    daysLeft: 11,
    outOfStockDays: 0,
    suggestedQuantity: 2470,
    suggestedPacks: 247,
    vendorId: 'v1',
    vendorName: 'Karnataka Traders',
    unitCost: 15.84,
    estimatedCost: 3912.48,
    trendPercent: null,
    weeklySales: [],
    lots: [],
    ...overrides,
  };
}

const loose = {
  packUnit: null,
  packUnitLabel: null,
  packSize: null,
  baseUnit: 'PCS',
  baseUnitLabel: 'PIECES',
  suggestedPacks: null,
};

describe('quantities are shown in the unit the shop counts the product in', () => {
  it('uses packs when the product has a pack size', () => {
    expect(inDisplayUnit(1200, item())).toBe('120 packs');
    expect(buyQuantity(item())).toBe('247 packs');
    expect(buyQuantityInBaseUnit(item())).toBe('2,470 tablets');
    expect(sellsLabel(item())).toBe('10.2 packs a day');
  });

  it('uses the base unit when it has none', () => {
    const row = item({ ...loose, stock: 30, dailySale: 6.67, suggestedQuantity: 210 });
    expect(inDisplayUnit(30, row)).toBe('30 pieces');
    expect(buyQuantity(row)).toBe('210 pieces');
    expect(buyQuantityInBaseUnit(row)).toBeNull();
    expect(sellsLabel(row)).toBe('6.7 pieces a day');
  });

  it('gives a slow seller per week, so it does not read "0.2 a day"', () => {
    expect(sellsLabel(item({ ...loose, dailySale: 0.19 }))).toBe('1.3 pieces a week');
  });

  it('drops the plural beside exactly one, and falls back to the unit code without a name', () => {
    expect(inDisplayUnit(1, item({ ...loose }))).toBe('1 piece');
    expect(sellsLabel(item({ ...loose, dailySale: 1 }))).toBe('1 piece a day');
    // 1.02 a day prints as "1", so the unit is singular too
    expect(sellsLabel(item({ ...loose, dailySale: 1.02 }))).toBe('1 piece a day');
    expect(sellsLabel(item({ ...loose, dailySale: 1.06 }))).toBe('1.1 pieces a day');
    expect(inDisplayUnit(5, item({ ...loose, baseUnit: 'STRIP', baseUnitLabel: null }))).toBe(
      '5 strip',
    );
  });

  it('has no quantity for a product that is too new', () => {
    const fresh = item({ status: 'TOO_NEW', suggestedQuantity: null, suggestedPacks: null });
    expect(buyQuantity(fresh)).toBeNull();
    expect(buyQuantityInBaseUnit(fresh)).toBeNull();
  });
});

describe('lastsLabel', () => {
  it('says out of stock when nothing can be sold, even if expired stock is on the shelf', () => {
    expect(lastsLabel(item({ stock: 80, usableStock: 0, daysLeft: 0 }))).toBe('Out of stock');
  });

  it('counts days in words', () => {
    expect(lastsLabel(item({ daysLeft: 0 }))).toBe('Less than a day');
    expect(lastsLabel(item({ daysLeft: 1 }))).toBe('1 day');
    expect(lastsLabel(item({ daysLeft: 11 }))).toBe('11 days');
  });
});

describe('expiringUnsold', () => {
  it('is the stock that will expire before it sells', () => {
    expect(expiringUnsold(item({ stock: 60, usableStock: 21 }))).toBe(39);
    expect(expiringUnsold(item())).toBe(0);
  });
});

describe('visibleItems', () => {
  const rows = [
    item({ productId: 'a', name: 'Amoxicillin 500mg', status: 'OUT_OF_STOCK' }),
    item({ productId: 'b', name: 'Paracetamol 500mg', status: 'LOW' }),
    item({ productId: 'c', name: 'Electral Sachet', companyName: 'FDC', status: 'TOO_NEW' }),
  ];
  const ids = (list: PurchaseSuggestionItem[]) => list.map((row) => row.productId);

  it('puts out-of-stock and low products under To buy, in the order the server sent them', () => {
    expect(ids(visibleItems(rows, 'toBuy', ''))).toEqual(['a', 'b']);
  });

  it('keeps too-new products on their own tab', () => {
    expect(ids(visibleItems(rows, 'outOfStock', ''))).toEqual(['a']);
    expect(ids(visibleItems(rows, 'tooNew', ''))).toEqual(['c']);
  });

  it('searches name, company and barcode without minding case', () => {
    expect(ids(visibleItems(rows, 'toBuy', '  PARA '))).toEqual(['b']);
    expect(ids(visibleItems(rows, 'tooNew', 'fdc'))).toEqual(['c']);
    expect(ids(visibleItems(rows, 'toBuy', '8901000000001'))).toEqual(['a', 'b']);
    expect(visibleItems(rows, 'toBuy', 'zzz')).toEqual([]);
  });
});

describe('parseCoverDays', () => {
  it('reads a whole number of days from 1 to 90', () => {
    expect(parseCoverDays('1')).toBe(1);
    expect(parseCoverDays(' 45 ')).toBe(45);
    expect(parseCoverDays('90')).toBe(90);
  });

  it('refuses anything else, so a half-typed box never reloads the list', () => {
    for (const text of ['', ' ', '0', '91', '120', '4.5', '-7', '1e1', 'ten', '0045']) {
      expect(parseCoverDays(text)).toBeNull();
    }
  });
});

describe('vendors', () => {
  const noVendor = { vendorId: null, vendorName: null };
  const rows = [
    item({ productId: 'a', name: 'Amoxicillin', vendorId: 'v2', vendorName: 'Mumbai Wholesale' }),
    item({ productId: 'b', name: 'Band-Aid', ...noVendor, estimatedCost: null, unitCost: null }),
    item({ productId: 'c', name: 'Cetirizine', estimatedCost: 100 }),
    item({ productId: 'd', name: 'Dolo', vendorId: 'v2', vendorName: 'Mumbai Wholesale' }),
    item({ productId: 'e', name: 'Electral', status: 'TOO_NEW', suggestedQuantity: null }),
  ];
  const ids = (list: PurchaseSuggestionItem[]) => list.map((row) => row.productId);

  it("groups by vendor in the order of each vendor's most urgent product, no vendor last", () => {
    const groups = groupByVendor(rows.slice(0, 4));

    expect(groups.map((group) => group.name)).toEqual([
      'Mumbai Wholesale',
      'Karnataka Traders',
      'No vendor',
    ]);
    expect(groups.map((group) => group.key)).toEqual(['v2', 'v1', NO_VENDOR]);
    expect(ids(groups[0].items)).toEqual(['a', 'd']);
  });

  it("adds up each vendor's order and counts the rows it cannot price", () => {
    const groups = groupByVendor(rows.slice(0, 4));

    expect(groups[0].estimatedCost).toBe(7824.96);
    expect(groups[0].uncosted).toBe(0);
    expect(groups[2].estimatedCost).toBeNull();
    expect(groups[2].uncosted).toBe(1);
    expect(orderValue(rows)).toEqual({ estimatedCost: 7924.96, uncosted: 1 });
  });

  it('leaves products with nothing to buy out of the order value', () => {
    expect(orderValue([rows[4]])).toEqual({ estimatedCost: null, uncosted: 0 });
  });

  it("filters to one vendor, and finds a product by its vendor's name", () => {
    expect(ids(visibleItems(rows, 'toBuy', '', 'v2'))).toEqual(['a', 'd']);
    expect(ids(visibleItems(rows, 'toBuy', '', NO_VENDOR))).toEqual(['b']);
    expect(ids(visibleItems(rows, 'toBuy', '', ALL_VENDORS))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(visibleItems(rows, 'toBuy', 'mumbai'))).toEqual(['a', 'd']);
  });
});

describe('the order sent to a vendor', () => {
  const rows = [
    item({ name: 'Paracetamol 500mg' }),
    item({
      name: 'ORS Powder 21g',
      companyName: null,
      ...loose,
      suggestedQuantity: 210,
    }),
    item({ name: 'Electral', status: 'TOO_NEW', suggestedQuantity: null, suggestedPacks: null }),
  ];

  it('lists what to buy in the unit it is bought in, and nothing that has no quantity', () => {
    expect(orderLines(rows)).toEqual([
      {
        name: 'Paracetamol 500mg',
        companyName: 'Cipla',
        quantity: '247 packs',
        baseQuantity: '2,470 tablets',
      },
      { name: 'ORS Powder 21g', companyName: null, quantity: '210 pieces', baseQuantity: null },
    ]);
  });

  it('reads as a message, with no prices in it', () => {
    const text = orderText({
      shopName: 'City Care Pharmacy',
      vendorName: 'Karnataka Traders',
      lines: orderLines(rows),
    });

    expect(text).toBe(
      [
        'Order for Karnataka Traders',
        'From City Care Pharmacy',
        '',
        '1. Paracetamol 500mg (Cipla) - 247 packs',
        '2. ORS Powder 21g - 210 pieces',
      ].join('\n'),
    );
    expect(text).not.toContain('₹');
  });

  it('still makes sense without a vendor or a shop name', () => {
    expect(orderText({ lines: orderLines(rows.slice(0, 1)) })).toBe(
      'Order\n\n1. Paracetamol 500mg (Cipla) - 247 packs',
    );
  });
});

describe('formatRupees and outOfStockNote', () => {
  it('shows whole rupees with Indian grouping', () => {
    expect(formatRupees(123456.4)).toBe('₹1,23,456');
  });

  it('mentions out-of-stock days only when there were at least two', () => {
    expect(outOfStockNote(item({ outOfStockDays: 14 }), 90)).toBe('Out of stock 14 of 90 days');
    expect(outOfStockNote(item({ outOfStockDays: 1 }), 90)).toBeNull();
    expect(outOfStockNote(item({ outOfStockDays: 0 }), 90)).toBeNull();
  });
});

describe('trend', () => {
  it('says how much faster or slower, and nothing for a change too small to matter', () => {
    expect(trend(item({ trendPercent: 20 }))).toEqual({ direction: 'up', text: '20%' });
    expect(trend(item({ trendPercent: -50 }))).toEqual({ direction: 'down', text: '50%' });
    expect(trend(item({ trendPercent: 4 }))).toBeNull();
    expect(trend(item({ trendPercent: -4 }))).toBeNull();
    expect(trend(item({ trendPercent: null }))).toBeNull();
  });
});

describe('cover', () => {
  it('measures the stock against the period plus its margin', () => {
    expect(cover(item({ daysLeft: 9 }), 30, 6)).toEqual({ fraction: 0.25, label: '9 days of 36' });
  });

  it('is empty when nothing can be sold and full when the stock outlasts the period', () => {
    expect(cover(item({ usableStock: 0, daysLeft: 0 }), 30, 6)).toEqual({
      fraction: 0,
      label: 'Out of stock',
    });
    expect(cover(item({ daysLeft: 50 }), 7, 2).fraction).toBe(1);
  });
});

describe('calculation', () => {
  it('writes out the sum behind the quantity, in base units, then whole packs', () => {
    // 101.94 tablets a day for 36 days is 3,670; 1,200 on the shelf; 2,470 to buy; 247 packs of 10
    expect(calculation(item(), 30, 6)).toEqual({
      rate: '101.9 tablets a day',
      days: 36,
      needed: '3,670 tablets',
      usable: '1,200 tablets',
      shortfall: '2,470 tablets',
      packs: '247 packs',
    });
  });

  it('has no pack step for a product without packs, and nothing at all without a quantity', () => {
    const row = item({ ...loose, dailySale: 3, usableStock: 6, suggestedQuantity: 102 });
    expect(calculation(row, 30, 6)).toMatchObject({
      rate: '3 pieces a day',
      needed: '108 pieces',
      shortfall: '102 pieces',
      packs: null,
    });
    expect(calculation(item({ status: 'TOO_NEW', suggestedQuantity: null }), 30, 6)).toBeNull();
  });
});

describe('weekBars', () => {
  it('scales each week against the best one and names it', () => {
    const bars = weekBars(item({ weeklySales: [0, 100, 200] }));

    expect(bars).toEqual([
      { label: '2 weeks ago', sold: '0 packs', height: 0 },
      { label: '1 week ago', sold: '10 packs', height: 0.5 },
      { label: 'This week', sold: '20 packs', height: 1 },
    ]);
  });

  it('is flat when nothing sold, and empty when there are no figures', () => {
    expect(weekBars(item({ weeklySales: [0, 0] })).map((bar) => bar.height)).toEqual([0, 0]);
    expect(weekBars(item())).toEqual([]);
  });
});

describe('lot expiry', () => {
  const now = new Date('2026-12-10T06:00:00Z');
  const lot = (expiryDate: string | null) => ({
    batchNo: 'B1',
    quantity: 10,
    expiryDate,
    receivedAt: null,
  });

  it('says when a lot expires, expired, or never does', () => {
    expect(expiryLabel(lot('2027-03-12T00:00:00Z'), now)).toBe('Expires 12 Mar 2027');
    expect(expiryLabel(lot('2026-12-03T00:00:00Z'), now)).toBe('Expired 3 Dec 2026');
    expect(expiryLabel(lot(null), now)).toBe('No expiry');
    expect(expiryLabel(lot('not a date'), now)).toBe('No expiry');
  });

  it('knows an expired lot from a live one', () => {
    expect(isExpired(lot('2026-12-03T00:00:00Z'), now)).toBe(true);
    expect(isExpired(lot('2027-03-12T00:00:00Z'), now)).toBe(false);
    expect(isExpired(lot(null), now)).toBe(false);
  });
});
