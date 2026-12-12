/**
 * Manual journal entry tour (spec guided-tour, wave 6). The form is the shared journal editor,
 * which puts these marks on its parts (`guideMarks`). Post Entry is only pointed at.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_JOURNAL_NEW_GUIDE_ID = 'accounting-journal-new';

export const ACCOUNTING_JOURNAL_NEW_MARKS = {
  templates: 'accounting-journal-new.templates',
  meta: 'accounting-journal-new.meta',
  lines: 'accounting-journal-new.lines',
  balance: 'accounting-journal-new.balance',
  actions: 'accounting-journal-new.actions',
} as const;

export const ACCOUNTING_JOURNAL_NEW_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_JOURNAL_NEW_MARKS.templates),
    title: 'Start from a template',
    body: 'Pick a common job like Cash → Bank or Expense (cash) to fill in the accounts. Then add the amounts.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_NEW_MARKS.meta),
    title: 'Date and narration',
    body: 'When it happened and what it is about, so you can find it later.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_NEW_MARKS.lines),
    title: 'Debit and credit',
    body: 'An entry has at least two lines. Debit is the account that receives, credit the one that gives.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_NEW_MARKS.balance),
    title: 'Balanced',
    body: 'Total debit must equal total credit. Post Entry works only once this says Balanced.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_NEW_MARKS.actions),
    title: 'Post Entry',
    body: 'Saves the entry straight away, marked as Manual. Cancel goes back to the journal.',
  },
];
