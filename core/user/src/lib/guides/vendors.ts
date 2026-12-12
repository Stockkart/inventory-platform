/** Vendors tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const VENDORS_GUIDE_ID = 'vendors';

export const VENDORS_MARKS = {
  search: 'vendors.search',
  create: 'vendors.new',
  table: 'vendors.table',
} as const;

export const VENDORS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(VENDORS_MARKS.search),
    title: 'Find a vendor',
    body: 'Search by name, email or phone, then press Search.',
  },
  {
    target: guideTarget(VENDORS_MARKS.create),
    title: 'Add a vendor',
    body: 'Give a phone or email, and a GSTIN or at least their state, so tax on your purchases is worked out right.',
  },
  {
    target: guideTarget(VENDORS_MARKS.table),
    title: 'Your vendors',
    body: 'Vendors are also added when you enter stock. Buy opens Product Entry for them; Return opens Return to vendor.',
  },
];
