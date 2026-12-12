/** Return to vendor tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const VENDOR_RETURN_GUIDE_ID = 'vendor-return';

export const VENDOR_RETURN_MARKS = {
  tabs: 'vendor-return.tabs',
  search: 'vendor-return.search',
  invoices: 'vendor-return.invoices',
  items: 'vendor-return.items',
  refund: 'vendor-return.refund',
  submit: 'vendor-return.submit',
  history: 'vendor-return.history',
} as const;

export function vendorReturnGuideSteps(page: {
  showTab: (tab: 'process' | 'history') => void;
}): PageGuideStep[] {
  return [
    {
      target: guideTarget(VENDOR_RETURN_MARKS.tabs),
      title: 'Two parts',
      body: 'Process return sends goods back to a vendor. Return history lists the ones already done.',
      prepare: () => page.showTab('process'),
    },
    {
      target: guideTarget(VENDOR_RETURN_MARKS.search),
      title: 'Find the purchase bill',
      body: 'Recent vendor bills show below. Search by vendor, invoice number, or a product or barcode on the bill.',
    },
    {
      target: guideTarget(VENDOR_RETURN_MARKS.invoices),
      title: 'Pick the bill',
      body: 'Click the bill the goods came on. Its items open under it, where you set what goes back.',
    },
    // The next three parts show once a bill is picked and a quantity is set.
    {
      target: guideTarget(VENDOR_RETURN_MARKS.items),
      title: 'What goes back',
      body: 'Enter how many selling units you are returning. It cannot be more than you have in stock now.',
    },
    {
      target: guideTarget(VENDOR_RETURN_MARKS.refund),
      title: 'How the vendor settles',
      body: 'Money back now as cash or online, or credit that lowers what you owe them.',
    },
    {
      target: guideTarget(VENDOR_RETURN_MARKS.submit),
      title: 'Save the return',
      body: 'Stock comes off the shelf and a debit note is made, ready to print. Debit notes go into your GST returns.',
    },
    {
      target: guideTarget(VENDOR_RETURN_MARKS.history),
      title: 'Past returns',
      body: 'Every return to a vendor with its debit note number.',
      prepare: () => page.showTab('history'),
    },
  ];
}
