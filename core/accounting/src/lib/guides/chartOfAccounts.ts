/** Chart of Accounts tour (spec guided-tour, wave 3). Points at New account, never opens it. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_CHART_GUIDE_ID = 'accounting-chart-of-accounts';

export const ACCOUNTING_CHART_MARKS = {
  search: 'accounting-chart-of-accounts.search',
  counts: 'accounting-chart-of-accounts.counts',
  accounts: 'accounting-chart-of-accounts.accounts',
  newAccount: 'accounting-chart-of-accounts.new-account',
} as const;

export const ACCOUNTING_CHART_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_CHART_MARKS.search),
    title: 'Find an account',
    body: 'Search by code, by name or by type, such as expense.',
  },
  {
    target: guideTarget(ACCOUNTING_CHART_MARKS.counts),
    title: 'Account counts',
    body: 'How many accounts you have, how many you added yourself and how many are switched off.',
  },
  {
    target: guideTarget(ACCOUNTING_CHART_MARKS.accounts),
    title: 'Your accounts',
    body: 'System accounts are set up for you and locked. Your own can be switched off, which hides them from new entries.',
  },
  {
    target: guideTarget(ACCOUNTING_CHART_MARKS.newAccount),
    title: 'New account',
    body: 'Add your own account, for example a separate expense like marketing. Pick a code near similar ones.',
  },
];
