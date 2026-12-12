/** Journal entry detail tour (spec guided-tour, wave 6). Reverse entry is only pointed at. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_JOURNAL_ENTRY_GUIDE_ID = 'accounting-journal-entry';

export const ACCOUNTING_JOURNAL_ENTRY_MARKS = {
  header: 'accounting-journal-entry.header',
  details: 'accounting-journal-entry.details',
  lines: 'accounting-journal-entry.lines',
  reverse: 'accounting-journal-entry.reverse',
} as const;

export const ACCOUNTING_JOURNAL_ENTRY_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_JOURNAL_ENTRY_MARKS.header),
    title: 'The entry',
    body: 'Its number, narration, status and where it came from, such as a sale or a manual entry.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_ENTRY_MARKS.details),
    title: 'Dates and links',
    body: 'When it happened and when it was posted. A reversed entry links to its reversal, and back.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_ENTRY_MARKS.lines),
    title: 'Lines',
    body: 'Each account with its debit or credit, and the totals, which always match. Click an account to open its ledger.',
  },
  {
    target: guideTarget(ACCOUNTING_JOURNAL_ENTRY_MARKS.reverse),
    title: 'Reverse entry',
    body: 'Posts a mirror entry that cancels this one; nothing is deleted. You are asked for a reason first.',
  },
];
