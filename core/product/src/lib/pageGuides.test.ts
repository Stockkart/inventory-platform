// Feature: guided-tour: every page tour points at parts its page really marks. The pages are too
// large to render here; the browser run covers the rest.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PageGuideStep } from '@inventory-platform/routing';
import * as guides from './pageGuides';

const src = (path: string) => readFileSync(resolve(__dirname, path), 'utf8');

/** The API's rule for an id saved on the account (GuideSeenService.GUIDE_ID). */
const GUIDE_ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

const noop = () => undefined;

interface Tour {
  name: string;
  id: string;
  idName: string;
  marks: Record<string, string>;
  marksName: string;
  steps: PageGuideStep[];
  page: string;
  /** Shared marks a step may also point at (the key strip, the dashboard frame). */
  shared?: string[];
}

const TOURS: Tour[] = [
  {
    name: 'Scan & Sell',
    id: guides.SCAN_SELL_GUIDE_ID,
    idName: 'SCAN_SELL_GUIDE_ID',
    marks: guides.SCAN_SELL_MARKS,
    marksName: 'SCAN_SELL_MARKS',
    steps: guides.SCAN_SELL_GUIDE_STEPS,
    page: '../pages/ScanSellPage.tsx',
    shared: ['page-keys'],
  },
  {
    name: 'Product Entry',
    id: guides.PRODUCT_ENTRY_GUIDE_ID,
    idName: 'PRODUCT_ENTRY_GUIDE_ID',
    marks: guides.PRODUCT_ENTRY_MARKS,
    marksName: 'PRODUCT_ENTRY_MARKS',
    steps: guides.PRODUCT_ENTRY_GUIDE_STEPS,
    page: '../pages/ProductEntryPage.tsx',
    shared: ['page-keys'],
  },
  {
    name: 'Checkout',
    id: guides.CHECKOUT_GUIDE_ID,
    idName: 'CHECKOUT_GUIDE_ID',
    marks: guides.CHECKOUT_MARKS,
    marksName: 'CHECKOUT_MARKS',
    steps: guides.CHECKOUT_GUIDE_STEPS,
    page: '../pages/CheckoutPage.tsx',
    shared: ['page-keys'],
  },
  {
    name: 'Product Search',
    id: guides.PRODUCT_SEARCH_GUIDE_ID,
    idName: 'PRODUCT_SEARCH_GUIDE_ID',
    marks: guides.PRODUCT_SEARCH_MARKS,
    marksName: 'PRODUCT_SEARCH_MARKS',
    steps: guides.PRODUCT_SEARCH_GUIDE_STEPS,
    page: '../pages/ProductSearchPage.tsx',
  },
  {
    name: 'History',
    id: guides.HISTORY_GUIDE_ID,
    idName: 'HISTORY_GUIDE_ID',
    marks: guides.HISTORY_MARKS,
    marksName: 'HISTORY_MARKS',
    steps: guides.historyGuideSteps({
      showTab: noop,
      customerReturns: true,
      supplierReturns: true,
    }),
    page: '../pages/HistoryPage.tsx',
  },
  {
    name: 'Return to customer',
    id: guides.CUSTOMER_RETURN_GUIDE_ID,
    idName: 'CUSTOMER_RETURN_GUIDE_ID',
    marks: guides.CUSTOMER_RETURN_MARKS,
    marksName: 'CUSTOMER_RETURN_MARKS',
    steps: guides.customerReturnGuideSteps({ showTab: noop }),
    page: '../pages/RefundPage.tsx',
  },
  {
    name: 'Return to vendor',
    id: guides.VENDOR_RETURN_GUIDE_ID,
    idName: 'VENDOR_RETURN_GUIDE_ID',
    marks: guides.VENDOR_RETURN_MARKS,
    marksName: 'VENDOR_RETURN_MARKS',
    steps: guides.vendorReturnGuideSteps({ showTab: noop }),
    page: '../pages/VendorReturnPage.tsx',
  },
  {
    name: 'Restock',
    id: guides.RESTOCK_GUIDE_ID,
    idName: 'RESTOCK_GUIDE_ID',
    marks: guides.RESTOCK_MARKS,
    marksName: 'RESTOCK_MARKS',
    steps: guides.RESTOCK_GUIDE_STEPS,
    page: '../pages/RestockPage.tsx',
  },
  {
    name: 'Stock corrections',
    id: guides.STOCK_CORRECTIONS_GUIDE_ID,
    idName: 'STOCK_CORRECTIONS_GUIDE_ID',
    marks: guides.STOCK_CORRECTIONS_MARKS,
    marksName: 'STOCK_CORRECTIONS_MARKS',
    steps: guides.stockCorrectionsGuideSteps({ showTab: noop }),
    page: '../pages/StockCorrectionsPage.tsx',
  },
  {
    name: 'Sell Estimate',
    id: guides.SELL_ESTIMATES_GUIDE_ID,
    idName: 'SELL_ESTIMATES_GUIDE_ID',
    marks: guides.SELL_ESTIMATES_MARKS,
    marksName: 'SELL_ESTIMATES_MARKS',
    steps: guides.SELL_ESTIMATES_GUIDE_STEPS,
    page: '../pages/EstimatesPage.tsx',
  },
  {
    name: 'Entry Estimate',
    id: guides.ENTRY_ESTIMATES_GUIDE_ID,
    idName: 'ENTRY_ESTIMATES_GUIDE_ID',
    marks: guides.ENTRY_ESTIMATES_MARKS,
    marksName: 'ENTRY_ESTIMATES_MARKS',
    steps: guides.ENTRY_ESTIMATES_GUIDE_STEPS,
    page: '../pages/StockEntryEstimatesPage.tsx',
  },
  {
    name: 'Cafe Sell',
    id: guides.CAFE_SELL_GUIDE_ID,
    idName: 'CAFE_SELL_GUIDE_ID',
    marks: guides.CAFE_SELL_MARKS,
    marksName: 'CAFE_SELL_MARKS',
    steps: guides.cafeSellGuideSteps({ showPane: noop }),
    page: '../pages/ScanSellPage.tsx',
    shared: [...guides.CAFE_SELL_SHARED_MARKS],
  },
  {
    name: 'Estimate workspace',
    id: guides.ESTIMATE_WORKSPACE_GUIDE_ID,
    idName: 'ESTIMATE_WORKSPACE_GUIDE_ID',
    marks: guides.ESTIMATE_WORKSPACE_MARKS,
    marksName: 'ESTIMATE_WORKSPACE_MARKS',
    steps: guides.ESTIMATE_WORKSPACE_GUIDE_STEPS,
    page: '../pages/ScanSellPage.tsx',
    shared: [...guides.ESTIMATE_WORKSPACE_SHARED_MARKS],
  },
  {
    name: 'Vendor invoices',
    id: guides.VENDOR_INVOICES_GUIDE_ID,
    idName: 'VENDOR_INVOICES_GUIDE_ID',
    marks: guides.VENDOR_INVOICES_MARKS,
    marksName: 'VENDOR_INVOICES_MARKS',
    steps: guides.VENDOR_INVOICES_GUIDE_STEPS,
    page: '../pages/VendorInvoicesPage.tsx',
  },
  {
    name: 'Cafe estimate',
    id: guides.CAFE_ESTIMATE_GUIDE_ID,
    idName: 'CAFE_ESTIMATE_GUIDE_ID',
    marks: guides.CAFE_ESTIMATE_MARKS,
    marksName: 'CAFE_ESTIMATE_MARKS',
    steps: guides.cafeEstimateGuideSteps({ showPane: noop }),
    page: '../pages/ScanSellPage.tsx',
    shared: [...guides.CAFE_ESTIMATE_SHARED_MARKS],
  },
  {
    name: 'Import',
    id: guides.IMPORT_GUIDE_ID,
    idName: 'IMPORT_GUIDE_ID',
    marks: guides.IMPORT_MARKS,
    marksName: 'IMPORT_MARKS',
    steps: guides.IMPORT_GUIDE_STEPS,
    page: '../pages/ImportPage.tsx',
  },
  {
    name: 'Barcodes',
    id: guides.BARCODES_GUIDE_ID,
    idName: 'BARCODES_GUIDE_ID',
    marks: guides.BARCODES_MARKS,
    marksName: 'BARCODES_MARKS',
    steps: guides.BARCODES_GUIDE_STEPS,
    page: '../pages/BarcodesPage.tsx',
  },
];

describe.each(TOURS)('$name tour', ({ id, idName, marks, marksName, steps, page, shared = [] }) => {
  const source = src(page);

  it('has an id the API accepts', () => {
    expect(id).toMatch(GUIDE_ID);
  });

  it('registers itself on the page', () => {
    expect(source).toContain('usePageGuide(');
    expect(source).toContain(`id: ${idName}`);
  });

  it('every mark is put on the page exactly once', () => {
    for (const key of Object.keys(marks)) {
      // `data-guide={X.key}`, or on the first row only (`i === 0 ? X.key : undefined`).
      const use = new RegExp(`data-guide=\\{[^{}]*\\b${marksName}\\.${key}\\b[^{}]*\\}`, 'g');
      expect(source.match(use)?.length ?? 0, `${marksName}.${key}`).toBe(1);
    }
  });

  it('every step points at one of its marks (or a shared part), each once, and every mark has a step', () => {
    const own = Object.values(marks).map((m) => `[data-guide="${m}"]`);
    const allowed = new Set([...own, ...shared.map((m) => `[data-guide="${m}"]`)]);
    const targets = steps.map((s) => s.target);
    // A part inside an own mark (`<mark> ul`) counts as that mark's.
    const inOwn = (target: string) => own.some((m) => target.startsWith(`${m} `));
    for (const target of targets) expect(allowed.has(target) || inOwn(target), target).toBe(true);
    expect(new Set(targets).size).toBe(targets.length);
    for (const target of own) expect(targets, target).toContain(target);
  });

  it('every step has a short title and one or two short sentences', () => {
    expect(steps.length).toBeLessThanOrEqual(10);
    for (const step of steps) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.title.length).toBeLessThanOrEqual(30);
      expect(step.body.length).toBeGreaterThan(0);
      expect(step.body.length).toBeLessThanOrEqual(160);
      expect(
        step.body.split(/[.!?](\s|$)/).filter((p) => p.trim().length > 1).length,
      ).toBeLessThanOrEqual(3);
    }
  });

  it('every mark name belongs to this tour', () => {
    for (const mark of Object.values(marks)) expect(mark.startsWith(`${id}.`), mark).toBe(true);
  });
});

describe('Cafe Sell tour', () => {
  const page = src('../pages/ScanSellPage.tsx');

  it('is its own tour on the cafe layout; Scan & Sell keeps its tour', () => {
    expect(guides.CAFE_SELL_GUIDE_ID).not.toBe(guides.SCAN_SELL_GUIDE_ID);
    expect(page).toContain('id: CAFE_SELL_GUIDE_ID');
    expect(page).toContain('id: SCAN_SELL_GUIDE_ID');
    // Cafe layout: the estimate tour in estimate mode, the cafe Sell tour otherwise.
    expect(page).toMatch(
      /isCafeSell\s*\?\s*isEstimateMode\s*\?\s*\{\s*id: CAFE_ESTIMATE_GUIDE_ID[\s\S]*?:\s*\{\s*id: CAFE_SELL_GUIDE_ID/,
    );
    expect(page).toMatch(
      /:\s*isEstimateMode\s*\?\s*\{\s*id: ESTIMATE_WORKSPACE_GUIDE_ID[\s\S]*?:\s*\{\s*id: SCAN_SELL_GUIDE_ID/,
    );
  });

  it('waits for the shop layout before any tour can start', () => {
    expect(page).toContain('ready: layoutKnown && !isLoadingCart && !isLoadingCatalog');
    expect(page).toContain('ready: layoutKnown && !isLoadingCart,');
  });

  it('explains the kitchen tickets without making a first visit pause for them', () => {
    const shown: string[] = [];
    const tickets = guides
      .cafeSellGuideSteps({ showPane: (p) => shown.push(p) })
      .find((s) => s.target === guides.CAFE_SELL_TICKETS_TARGET);
    expect(tickets?.title).toBe('Kitchen tickets');
    // there is a list only after a KOT: a short wait, then the step leaves itself out
    expect(tickets?.optional).toBe(true);
    // the list sits on the order side, which a phone may be hiding
    tickets?.prepare?.();
    expect(shown).toEqual(['order']);
    const steps = guides.cafeSellGuideSteps({ showPane: noop });
    // the ticket strip is the list inside the KOT bar the page wraps
    expect(src('../../../../plugins/cafe/src/ui/KotTicketStrip.tsx')).toMatch(/<Stack\s+as="ul"/);
    const order = steps.find((s) => s.title === 'Current order');
    expect(order?.body).toContain('no cancellation slip');
  });

  it('shows the menu side for menu steps and the order side for order steps', () => {
    const shown: string[] = [];
    const steps = guides.cafeSellGuideSteps({ showPane: (pane) => shown.push(pane) });
    for (const step of steps) step.prepare?.();
    expect(shown).toEqual(['menu', 'menu', 'order', 'order', 'order', 'order', 'order']);
  });

  it('on a table, has no Print KOT step and names no button the table screen lacks (cafe-dine-in-ux C1)', () => {
    const steps = guides.cafeSellGuideSteps({ showPane: noop, onTable: true });
    const plain = guides.cafeSellGuideSteps({ showPane: noop });
    expect(steps.map((s) => s.title)).toEqual(
      plain.map((s) => s.title).filter((t) => t !== 'Print KOT' && t !== 'Kitchen tickets'),
    );
    for (const step of steps) expect(step.body).not.toMatch(/Print KOT|Process Payment|Clear Cart/);
  });

  it('does not talk about barcodes or changing prices, which the cafe layout does not have', () => {
    for (const step of guides.cafeSellGuideSteps({ showPane: noop })) {
      expect(step.body.toLowerCase()).not.toContain('barcode');
      expect(step.body.toLowerCase()).not.toContain('price');
    }
  });
});

describe('History tour', () => {
  it('leaves out the return tabs a shop does not have', () => {
    const titles = guides
      .historyGuideSteps({ showTab: noop, customerReturns: false, supplierReturns: false })
      .map((s) => s.title);
    expect(titles).not.toContain('Customer returns');
    expect(titles).not.toContain('Supplier returns');
  });

  it('opens each record tab before showing it', () => {
    const shown: string[] = [];
    for (const step of guides.historyGuideSteps({
      showTab: (tab) => shown.push(tab),
      customerReturns: true,
      supplierReturns: true,
    })) {
      step.prepare?.();
    }
    expect(shown).toEqual([
      'saleHistory',
      'purchaseHistory',
      'customerReturnHistory',
      'vendorReturnHistory',
    ]);
  });
});

// core/pricing has no test runner of its own: check its tour from its files.
describe('Pricing tour (core/pricing)', () => {
  const guide = src('../../../pricing/src/lib/pricingGuide.ts');
  const page = src('../../../pricing/src/pages/PricingPage.tsx');
  const keys = [...guide.matchAll(/^ {2}(\w+): 'pricing\.[a-z-]+',$/gm)].map((m) => m[1]);

  it('has marks, each on the page once and each with a step', () => {
    expect(keys.length).toBeGreaterThan(0);
    expect(page).toContain('usePageGuide(');
    expect(page).toContain('id: PRICING_GUIDE_ID');
    for (const key of keys) {
      expect(page.split(`data-guide={PRICING_MARKS.${key}}`).length - 1, key).toBe(1);
      expect(guide.split(`guideTarget(PRICING_MARKS.${key})`).length - 1, key).toBe(1);
    }
  });
});

// core/credit has no test runner of its own: check its tour from its files.
describe('Credit balances tour (core/credit)', () => {
  const guide = src('../../../credit/src/lib/creditGuide.ts');
  const page = src('../../../credit/src/pages/CreditPage.tsx');
  const keys = [...guide.matchAll(/^ {2}(\w+): 'credit\.[a-z-]+',$/gm)].map((m) => m[1]);

  it('has marks, each on the page once and each with a step', () => {
    expect(keys.length).toBeGreaterThan(0);
    expect(page).toContain('usePageGuide(');
    expect(page).toContain('id: CREDIT_GUIDE_ID');
    for (const key of keys) {
      expect(page.split(`data-guide={CREDIT_MARKS.${key}}`).length - 1, key).toBe(1);
      expect(guide.split(`guideTarget(CREDIT_MARKS.${key})`).length - 1, key).toBe(1);
    }
  });
});
