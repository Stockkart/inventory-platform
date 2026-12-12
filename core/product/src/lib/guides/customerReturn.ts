/** Return to customer tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const CUSTOMER_RETURN_GUIDE_ID = 'customer-return';

export const CUSTOMER_RETURN_MARKS = {
  tabs: 'customer-return.tabs',
  search: 'customer-return.search',
  sales: 'customer-return.sales',
  items: 'customer-return.items',
  refund: 'customer-return.refund',
  submit: 'customer-return.submit',
  history: 'customer-return.history',
} as const;

export function customerReturnGuideSteps(page: {
  showTab: (tab: 'process' | 'history') => void;
}): PageGuideStep[] {
  return [
    {
      target: guideTarget(CUSTOMER_RETURN_MARKS.tabs),
      title: 'Two parts',
      body: 'Process Return records a new return. Return History lists the ones already done.',
      prepare: () => page.showTab('process'),
    },
    {
      target: guideTarget(CUSTOMER_RETURN_MARKS.search),
      title: 'Find the sale',
      body: 'Recent sales show below. Search by the customer’s name, phone or email, or by invoice number.',
    },
    {
      target: guideTarget(CUSTOMER_RETURN_MARKS.sales),
      title: 'Pick the bill',
      body: 'Click the sale the goods came from. Its items open under it, where you set quantities and how to refund.',
    },
    // The next three parts show once a sale is picked and a quantity is set.
    {
      target: guideTarget(CUSTOMER_RETURN_MARKS.items),
      title: 'What comes back',
      body: 'Set the return quantity for each item. It cannot be more than was sold.',
    },
    {
      target: guideTarget(CUSTOMER_RETURN_MARKS.refund),
      title: 'How you pay them back',
      body: 'Cash, online, or credit that lowers what they owe you, or a mix.',
    },
    {
      target: guideTarget(CUSTOMER_RETURN_MARKS.submit),
      title: 'Save the return',
      body: 'Stock goes back on the shelf and a credit note is made, ready to print.',
    },
    {
      target: guideTarget(CUSTOMER_RETURN_MARKS.history),
      title: 'Past returns',
      body: 'Every return with its credit note number.',
      prepare: () => page.showTab('history'),
    },
  ];
}
