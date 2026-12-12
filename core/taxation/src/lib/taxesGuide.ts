/**
 * Taxes tour: GSTR-1 in detail, then GSTR-2 and GSTR-3B, each tab opened in turn (spec
 * guided-tour, wave 3). The product module's `pageGuides.test.ts` checks it (this module has no
 * test runner).
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import type { TaxTabId } from '../ui/TaxTabs';

export const TAXES_GUIDE_ID = 'taxes';

export const TAXES_MARKS = {
  tabs: 'taxes.tabs',
  gstr1Month: 'taxes.gstr1-month',
  hsn: 'taxes.hsn',
  gstr1Sections: 'taxes.gstr1-sections',
  gstr1Section: 'taxes.gstr1-section',
  gstr2: 'taxes.gstr2',
  gstr3b: 'taxes.gstr3b',
} as const;

export function taxesGuideSteps(page: { showTab: (tab: TaxTabId) => void }): PageGuideStep[] {
  const gstr1 = () => page.showTab('gstr1');
  return [
    {
      target: guideTarget(TAXES_MARKS.tabs),
      title: 'Three returns',
      body: 'GSTR-1 is your sales, GSTR-2 your purchases, and GSTR-3B the monthly summary where the tax is paid.',
      prepare: gstr1,
    },
    {
      target: guideTarget(TAXES_MARKS.gstr1Month),
      title: 'Month and files',
      body: 'Pick the month. Download Excel for your accountant, or Offline JSON to upload on the GST portal.',
      prepare: gstr1,
    },
    {
      target: guideTarget(TAXES_MARKS.hsn),
      title: 'Fix HSN codes first',
      body: 'Some products have a missing or wrong HSN code. The portal rejects the return until each has 4, 6 or 8 digits.',
      // No prepare: the warning shows only when there is a problem, and a prepared step would
      // make everyone else wait for it. The tour starts on GSTR-1, so it is there when needed.
    },
    {
      target: guideTarget(TAXES_MARKS.gstr1Sections),
      title: 'Return sections',
      body: 'B2B is bills to GST-registered buyers. B2C, notes, exports, exempt sales, HSN totals and bill numbers each have a tab.',
      prepare: gstr1,
    },
    {
      target: guideTarget(TAXES_MARKS.gstr1Section),
      title: 'Section figures',
      body: 'Totals for the open section, then every line as the portal expects it. Check them before you file.',
      prepare: gstr1,
    },
    {
      target: guideTarget(TAXES_MARKS.gstr2),
      title: 'GSTR-2: purchases',
      body: 'Your purchase bills by section, to check supplier bills and the input tax you can claim.',
      prepare: () => page.showTab('gstr2'),
    },
    {
      target: guideTarget(TAXES_MARKS.gstr3b),
      title: 'GSTR-3B: monthly summary',
      body: 'Tax on sales, input credit, and the tax to pay, split into what credit covers and what you pay in cash.',
      prepare: () => page.showTab('gstr3b'),
    },
  ];
}
