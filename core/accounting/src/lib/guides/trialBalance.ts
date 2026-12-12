/** Trial Balance tour (spec guided-tour, wave 3). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_TRIAL_BALANCE_GUIDE_ID = 'accounting-trial-balance';

export const ACCOUNTING_TRIAL_BALANCE_MARKS = {
  asOf: 'accounting-trial-balance.as-of',
  totals: 'accounting-trial-balance.totals',
  accounts: 'accounting-trial-balance.accounts',
  status: 'accounting-trial-balance.status',
} as const;

export const ACCOUNTING_TRIAL_BALANCE_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_TRIAL_BALANCE_MARKS.asOf),
    title: 'Pick a date',
    body: 'See every account’s balance as it stood at the end of that day. It starts at today.',
  },
  {
    target: guideTarget(ACCOUNTING_TRIAL_BALANCE_MARKS.totals),
    title: 'Debit and credit totals',
    body: 'The two totals must be the same. If they differ, something was posted wrong.',
  },
  {
    target: guideTarget(ACCOUNTING_TRIAL_BALANCE_MARKS.accounts),
    title: 'Balances by type',
    body: 'Assets, liabilities, equity, income and expenses, each with a subtotal. Click an account to open its ledger.',
  },
  {
    target: guideTarget(ACCOUNTING_TRIAL_BALANCE_MARKS.status),
    title: 'Balanced or not',
    body: 'Balanced means your books add up. Out of balance means check recent entries before posting more.',
  },
];
