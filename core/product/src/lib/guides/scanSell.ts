/** Scan & Sell tour (spec guided-tour). Marks are `data-guide` names on ScanSellPage. */
import { PAGE_KEYS_GUIDE, guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const SCAN_SELL_GUIDE_ID = 'scan-sell';

export const SCAN_SELL_MARKS = {
  bills: 'scan-sell.bills',
  search: 'scan-sell.search',
  bill: 'scan-sell.bill',
  view: 'scan-sell.view',
  customer: 'scan-sell.customer',
  totals: 'scan-sell.totals',
  margins: 'scan-sell.margins',
  payment: 'scan-sell.payment',
} as const;

export const SCAN_SELL_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(SCAN_SELL_MARKS.bills),
    title: 'Open bills',
    body: 'Keep several bills open at once, for a customer who steps away. Pick one to carry on, or + New for another.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.search),
    title: 'Scan or search',
    body: 'Scan a barcode, or type a product name and press Enter. The item goes straight into the bill.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.bill),
    title: 'The bill',
    body: 'Every item you add shows here. Change the quantity or the price on its line.',
  },
  // The view switch and the margin block show only once the bill has items.
  {
    target: guideTarget(SCAN_SELL_MARKS.view),
    title: 'Cards or table',
    body: 'Switch between roomy cards and a compact table of the lines.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.customer),
    title: 'Customer',
    body: 'Billing a regular customer? Pick them here. Leave it for a walk-in sale.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.totals),
    title: 'Totals and charges',
    body: 'Subtotal, tax and total update as you add items. Add a delivery or other charge here.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.margins),
    title: 'Your margin',
    body: 'Cost, profit and margin on this bill. Press ~ to hide them when a customer can see the screen.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.payment),
    title: 'Take payment',
    body: 'When the bill is ready, press Process Payment to choose how the customer pays and print the bill.',
  },
  {
    target: guideTarget(PAGE_KEYS_GUIDE),
    title: 'Keys for this page',
    body: 'These keys work on this page without the mouse. Esc always takes you back to the scan box.',
  },
];
