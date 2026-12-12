/** Accounting overview tour (spec guided-tour, wave 3). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_GUIDE_ID = 'accounting';

export const ACCOUNTING_MARKS = {
  sections: 'accounting.sections',
  balances: 'accounting.balances',
  recent: 'accounting.recent',
  templates: 'accounting.templates',
  manualEntry: 'accounting.manual-entry',
  rebuild: 'accounting.rebuild',
} as const;

export const ACCOUNTING_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_MARKS.sections),
    title: 'Your books',
    body: 'Each tab is one part of your books: entries, account ledgers, party balances, reports and your list of accounts.',
  },
  {
    target: guideTarget(ACCOUNTING_MARKS.balances),
    title: 'Money at a glance',
    body: 'Cash, bank, stock at cost, what customers owe you and what you owe vendors, as your books stand today.',
  },
  {
    target: guideTarget(ACCOUNTING_MARKS.recent),
    title: 'Recent entries',
    body: 'Sales, purchases and payments write these entries by themselves. Click an entry number to see its lines.',
  },
  {
    target: guideTarget(ACCOUNTING_MARKS.templates),
    title: 'Quick templates',
    body: 'Ready-made entries for common jobs like a bank deposit or an expense, plus opening balances and reports.',
  },
  {
    target: guideTarget(ACCOUNTING_MARKS.manualEntry),
    title: 'Manual entry',
    body: 'Post a one-off adjustment by hand. You rarely need it, because daily work posts itself.',
  },
  {
    target: guideTarget(ACCOUNTING_MARKS.rebuild),
    title: 'Rebuild books',
    body: 'Posts every purchase bill again with today’s settings and replaces its old entries. It cannot be undone, so use it with care.',
  },
];
