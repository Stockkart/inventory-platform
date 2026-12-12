/** History tour (spec guided-tour, wave 1). Steps switch tabs to show each record. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HISTORY_GUIDE_ID = 'history';

export const HISTORY_MARKS = {
  tabs: 'history.tabs',
  filters: 'history.filters',
  sales: 'history.sales',
  purchases: 'history.purchases',
  customerReturns: 'history.customer-returns',
  supplierReturns: 'history.supplier-returns',
} as const;

export type HistoryGuideTab =
  | 'saleHistory'
  | 'purchaseHistory'
  | 'customerReturnHistory'
  | 'vendorReturnHistory';

export function historyGuideSteps(page: {
  showTab: (tab: HistoryGuideTab) => void;
  customerReturns: boolean;
  supplierReturns: boolean;
}): PageGuideStep[] {
  const steps: PageGuideStep[] = [
    {
      target: guideTarget(HISTORY_MARKS.tabs),
      title: 'Your records',
      body: 'Sales, purchase bills and, if your shop takes returns, returns each have a tab. Nothing here can be changed.',
    },
    {
      target: guideTarget(HISTORY_MARKS.filters),
      title: 'Find a bill',
      body: 'Filter by dates, invoice number, product, customer or vendor, then press Apply. The list changes only when you do.',
    },
    {
      target: guideTarget(HISTORY_MARKS.sales),
      title: 'Sale history',
      body: 'Every finished sale, newest first. Open one to see what was sold.',
      prepare: () => page.showTab('saleHistory'),
    },
    {
      target: guideTarget(HISTORY_MARKS.purchases),
      title: 'Purchase history',
      body: 'Bills from your vendors, saved from Product Entry.',
      prepare: () => page.showTab('purchaseHistory'),
    },
  ];
  if (page.customerReturns) {
    steps.push({
      target: guideTarget(HISTORY_MARKS.customerReturns),
      title: 'Customer returns',
      body: 'Goods customers brought back, with their credit notes. Record a new one on Return to customer.',
      prepare: () => page.showTab('customerReturnHistory'),
    });
  }
  if (page.supplierReturns) {
    steps.push({
      target: guideTarget(HISTORY_MARKS.supplierReturns),
      title: 'Supplier returns',
      body: 'Goods you sent back to vendors, with their debit notes. Record a new one on Return to vendor.',
      prepare: () => page.showTab('vendorReturnHistory'),
    });
  }
  return steps;
}
