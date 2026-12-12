/** Vendor and customer statement tour, one tour worded per page (spec guided-tour, wave 6). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_STATEMENT_GUIDE_ID = 'accounting-statement';

export const ACCOUNTING_STATEMENT_MARKS = {
  dates: 'accounting-statement.dates',
  balances: 'accounting-statement.balances',
  entries: 'accounting-statement.entries',
} as const;

export function accountingStatementGuideSteps(partyType: 'VENDOR' | 'CUSTOMER'): PageGuideStep[] {
  const vendor = partyType === 'VENDOR';
  return [
    {
      target: guideTarget(ACCOUNTING_STATEMENT_MARKS.dates),
      title: 'Choose dates',
      body: 'Show only the entries in this period. Clear shows everything.',
    },
    {
      target: guideTarget(ACCOUNTING_STATEMENT_MARKS.balances),
      title: 'Opening and closing',
      body: vendor
        ? 'What stood between you and this supplier before the start date, and where it stands at the end.'
        : 'What stood between you and this customer before the start date, and where it stands at the end.',
    },
    {
      target: guideTarget(ACCOUNTING_STATEMENT_MARKS.entries),
      title: 'Every entry',
      body: vendor
        ? 'Each purchase, return or payment with the balance after it. Click an entry number to open it.'
        : 'Each sale, return or payment with the balance after it. Click an entry number to open it.',
    },
  ];
}
