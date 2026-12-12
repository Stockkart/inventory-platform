/** Vendor invoices tour (spec guided-tour, wave 6), on its own page only, not inside History. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const VENDOR_INVOICES_GUIDE_ID = 'vendor-invoices';

export const VENDOR_INVOICES_MARKS = {
  search: 'vendor-invoices.search',
  tips: 'vendor-invoices.tips',
  list: 'vendor-invoices.list',
  view: 'vendor-invoices.view',
} as const;

export const VENDOR_INVOICES_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(VENDOR_INVOICES_MARKS.search),
    title: 'Find a bill',
    body: 'Search by product, barcode, invoice number or vendor name.',
  },
  {
    target: guideTarget(VENDOR_INVOICES_MARKS.tips),
    title: 'Search tips',
    body: 'One search looks at the invoice number, the vendor and every product line. Use | for either word, like paracetamol|dolo.',
  },
  {
    target: guideTarget(VENDOR_INVOICES_MARKS.list),
    title: 'Supplier bills',
    body: 'Every bill linked to stock you registered, with its vendor, date, lines and total.',
  },
  {
    target: guideTarget(VENDOR_INVOICES_MARKS.view),
    title: 'View a bill',
    body: 'View opens its lines and totals. You can correct a mistake there, and the accounts follow.',
  },
];
