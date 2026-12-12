/** Journal tour (spec guided-tour, wave 3). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_JOURNAL_GUIDE_ID = 'accounting-journal';

export const ACCOUNTING_JOURNAL_MARKS = {
  filters: 'accounting-journal.filters',
  list: 'accounting-journal.list',
  manualEntry: 'accounting-journal.manual-entry',
} as const;

export const ACCOUNTING_JOURNAL_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_JOURNAL_MARKS.filters),
    title: 'Filter entries',
    body: 'Show only entries from one source, such as sales or vendor payments, or only between two dates. Clear shows all again.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_MARKS.list),
    title: 'Every entry',
    body: 'Each sale, purchase and payment makes one balanced entry here. Click an entry number to see its debit and credit lines.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_MARKS.manualEntry),
    title: 'Manual entry',
    body: 'Post an adjustment by hand, such as a bank charge or money the owner takes out.',
  },
];
