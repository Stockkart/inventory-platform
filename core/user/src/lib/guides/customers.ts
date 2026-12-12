/** Customers tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const CUSTOMERS_GUIDE_ID = 'customers';

export const CUSTOMERS_MARKS = {
  search: 'customers.search',
  create: 'customers.new',
  table: 'customers.table',
} as const;

export const CUSTOMERS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(CUSTOMERS_MARKS.search),
    title: 'Find a customer',
    body: 'Search by name, phone, email, GSTIN, PAN or DL number, then press Search.',
  },
  {
    target: guideTarget(CUSTOMERS_MARKS.create),
    title: 'Add a customer',
    body: 'Save regular buyers with a phone, email or GSTIN; a GSTIN fills in their name and address. Walk-in sales need no customer.',
  },
  {
    target: guideTarget(CUSTOMERS_MARKS.table),
    title: 'Your customers',
    body: 'Edit their details, start a sale for them with Sell, or take goods back with Return.',
  },
];
