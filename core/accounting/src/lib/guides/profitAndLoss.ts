/** Profit & Loss tour (spec guided-tour, wave 6). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_PNL_GUIDE_ID = 'accounting-pnl';

export const ACCOUNTING_PNL_MARKS = {
  dates: 'accounting-pnl.dates',
  totals: 'accounting-pnl.totals',
  revenue: 'accounting-pnl.revenue',
  expenses: 'accounting-pnl.expenses',
} as const;

export const ACCOUNTING_PNL_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_PNL_MARKS.dates),
    title: 'Pick the dates',
    body: 'Choose a period, then press Search. It starts at the first of this month.',
  },
  {
    target: guideTarget(ACCOUNTING_PNL_MARKS.totals),
    title: 'Profit at a glance',
    body: 'Total revenue, total expenses and what is left. A negative net profit is a loss.',
  },
  {
    target: guideTarget(ACCOUNTING_PNL_MARKS.revenue),
    title: 'Revenue',
    body: 'Money earned from sales and other income in these dates. Click an account to see every posting behind it.',
  },
  {
    target: guideTarget(ACCOUNTING_PNL_MARKS.expenses),
    title: 'Expenses',
    body: 'What running the shop cost in these dates, account by account.',
  },
];
