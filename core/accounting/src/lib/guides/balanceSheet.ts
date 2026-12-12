/** Balance Sheet tour (spec guided-tour, wave 6). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_BALANCE_SHEET_GUIDE_ID = 'accounting-balance-sheet';

export const ACCOUNTING_BALANCE_SHEET_MARKS = {
  asOf: 'accounting-balance-sheet.as-of',
  totals: 'accounting-balance-sheet.totals',
  assets: 'accounting-balance-sheet.assets',
  liabilities: 'accounting-balance-sheet.liabilities',
  equity: 'accounting-balance-sheet.equity',
} as const;

export const ACCOUNTING_BALANCE_SHEET_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_BALANCE_SHEET_MARKS.asOf),
    title: 'Pick a date',
    body: 'See what the shop owns and owes at the end of that day, then press Search.',
  },
  {
    target: guideTarget(ACCOUNTING_BALANCE_SHEET_MARKS.totals),
    title: 'Do they match?',
    body: 'Total assets should equal liabilities plus equity. Balanced means they agree; Imbalance shows the gap.',
  },
  {
    target: guideTarget(ACCOUNTING_BALANCE_SHEET_MARKS.assets),
    title: 'Assets',
    body: 'What the shop owns or is owed: cash, bank, stock and customer dues.',
  },
  {
    target: guideTarget(ACCOUNTING_BALANCE_SHEET_MARKS.liabilities),
    title: 'Liabilities',
    body: 'What the shop owes, such as vendor bills and loans.',
  },
  {
    target: guideTarget(ACCOUNTING_BALANCE_SHEET_MARKS.equity),
    title: 'Equity',
    body: 'The owner’s stake plus the profit kept in the business.',
  },
];
