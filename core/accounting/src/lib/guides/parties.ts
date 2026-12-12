/**
 * Vendors and Customers tour (spec guided-tour, wave 3). Both pages share one layout, so they
 * share one tour: seen on one, it does not start by itself on the other.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_PARTIES_GUIDE_ID = 'accounting-parties';

export const ACCOUNTING_PARTIES_MARKS = {
  filters: 'accounting-parties.filters',
  totals: 'accounting-parties.totals',
  list: 'accounting-parties.list',
} as const;

export function accountingPartiesGuideSteps(partyType: 'VENDOR' | 'CUSTOMER'): PageGuideStep[] {
  const vendors = partyType === 'VENDOR';
  return [
    {
      target: guideTarget(ACCOUNTING_PARTIES_MARKS.filters),
      title: 'Search and dates',
      body: vendors
        ? 'Search a supplier by name, or pick dates to see only the activity in that period.'
        : 'Search a customer by name, or pick dates to see only the activity in that period.',
    },
    {
      target: guideTarget(ACCOUNTING_PARTIES_MARKS.totals),
      title: vendors ? 'Total you owe' : 'Total owed to you',
      body: vendors
        ? 'What you owe all suppliers together, and how many suppliers have activity.'
        : 'What all customers owe you together, and how many customers have activity.',
    },
    {
      target: guideTarget(ACCOUNTING_PARTIES_MARKS.list),
      title: vendors ? 'Each supplier' : 'Each customer',
      body: vendors
        ? 'Purchases, payments, what you still owe and the last activity. Click a name for its full statement.'
        : 'Sales, payments, what they still owe and the last activity. Click a name for its full statement.',
    },
  ];
}
