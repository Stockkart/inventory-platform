/**
 * Opening balances tour (spec guided-tour, wave 6). The form is the shared journal editor, which
 * puts these marks on its parts (`guideMarks`). Post opening balances is only pointed at.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_OPENING_GUIDE_ID = 'accounting-opening';

export const ACCOUNTING_OPENING_MARKS = {
  posted: 'accounting-opening.posted',
  meta: 'accounting-opening.meta',
  lines: 'accounting-opening.lines',
  balance: 'accounting-opening.balance',
  actions: 'accounting-opening.actions',
} as const;

export const ACCOUNTING_OPENING_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_OPENING_MARKS.posted),
    title: 'Already posted',
    body: 'Opening balances can be posted once. To redo them, open that entry and reverse it first.',
  },
  {
    target: guideTarget(ACCOUNTING_OPENING_MARKS.meta),
    title: 'Date and note',
    body: 'The day you start keeping books here, usually the day your old books end, and a short note.',
  },
  {
    target: guideTarget(ACCOUNTING_OPENING_MARKS.lines),
    title: 'What you had and owed',
    body: 'One line per account: cash, bank, stock, customer and vendor dues. What you have is a debit, what you owe a credit.',
  },
  {
    target: guideTarget(ACCOUNTING_OPENING_MARKS.balance),
    title: 'Balanced',
    body: 'Both sides must add up to the same total before you can post.',
  },
  {
    target: guideTarget(ACCOUNTING_OPENING_MARKS.actions),
    title: 'Post once',
    body: 'Post opening balances saves the entry straight away. Check the lines first.',
  },
];
