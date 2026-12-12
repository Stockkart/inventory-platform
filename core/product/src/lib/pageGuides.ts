/**
 * The page tours of Scan & Sell and Product Entry (spec guided-tour). Each step points at a part
 * of the page marked `data-guide="<mark>"`; the marks are listed here so the page and the tour
 * cannot drift apart unnoticed (`pageGuides.test.ts` checks the page source carries every mark).
 */
import { PAGE_KEYS_GUIDE, guideTarget, type PageGuideStep } from '@inventory-platform/shell';

export const SCAN_SELL_GUIDE_ID = 'scan-sell';

export const SCAN_SELL_MARKS = {
  search: 'scan-sell.search',
  bill: 'scan-sell.bill',
  customer: 'scan-sell.customer',
  payment: 'scan-sell.payment',
} as const;

export const SCAN_SELL_GUIDE_STEPS: PageGuideStep[] = [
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
  {
    target: guideTarget(SCAN_SELL_MARKS.customer),
    title: 'Customer',
    body: 'Billing a regular customer? Pick them here. Leave it for a walk-in sale.',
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

export const PRODUCT_ENTRY_GUIDE_ID = 'product-entry';

export const PRODUCT_ENTRY_MARKS = {
  upload: 'product-entry.upload',
  vendor: 'product-entry.vendor',
  products: 'product-entry.products',
  view: 'product-entry.view',
  register: 'product-entry.register',
} as const;

export const PRODUCT_ENTRY_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.upload),
    title: 'Start from a photo',
    body: "Have the vendor's bill? Upload a photo and we fill in the products for you to check.",
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.vendor),
    title: 'Vendor and bill details',
    body: 'Pick the vendor here. The bill number and date just below are entered once and apply to every product.',
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.products),
    title: 'Add the products',
    body: 'Press Add Product for each item. Start typing a name to pick a product you already stock.',
  },
  // The next two parts exist only once the bill has a product; the tour leaves them out before.
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.view),
    title: 'Form or grid',
    body: 'Switch between one product at a time and a grid of all of them.',
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.register),
    title: 'Save the stock',
    body: 'Choose how the vendor was paid, then Register to add the stock.',
  },
  {
    target: guideTarget(PAGE_KEYS_GUIDE),
    title: 'Keys for this page',
    body: 'Add a product and register the bill from the keyboard.',
  },
];
