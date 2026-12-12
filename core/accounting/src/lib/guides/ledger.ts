/** Ledger tour (spec guided-tour, wave 3). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCOUNTING_LEDGER_GUIDE_ID = 'accounting-ledger';

export const ACCOUNTING_LEDGER_MARKS = {
  accounts: 'accounting-ledger.accounts',
  closing: 'accounting-ledger.closing',
  dates: 'accounting-ledger.dates',
  postings: 'accounting-ledger.postings',
} as const;

export const ACCOUNTING_LEDGER_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCOUNTING_LEDGER_MARKS.accounts),
    title: 'Pick an account',
    body: 'All your accounts grouped by type, with their balance today. Search by code or name.',
  },
  {
    target: guideTarget(ACCOUNTING_LEDGER_MARKS.closing),
    title: 'Closing balance',
    body: 'What the chosen account stands at today, worked out from every posting on it.',
  },
  {
    target: guideTarget(ACCOUNTING_LEDGER_MARKS.dates),
    title: 'Choose dates',
    body: 'Show only the postings between two dates. Clear shows them all again.',
  },
  {
    target: guideTarget(ACCOUNTING_LEDGER_MARKS.postings),
    title: 'Postings',
    body: 'Every debit and credit on this account, with the balance after each one. Click an entry to open it.',
  },
];
