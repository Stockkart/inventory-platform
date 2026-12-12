/** Credit balances tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const CREDIT_GUIDE_ID = 'credit';

export const CREDIT_MARKS = {
  parties: 'credit.parties',
  start: 'credit.start',
  record: 'credit.record',
  ledger: 'credit.ledger',
} as const;

export const CREDIT_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(CREDIT_MARKS.parties),
    title: 'Who owes what',
    body: 'Customers who owe you and vendors you owe, still open first. Search finds anyone, even settled ones.',
  },
  {
    target: guideTarget(CREDIT_MARKS.start),
    title: 'Get started',
    body: 'Balances appear when you sell or buy on credit. You can also add an opening amount here.',
  },
  {
    target: guideTarget(CREDIT_MARKS.record),
    title: 'Record activity',
    body: 'Pick someone on the left, then add to what they owe or record a payment and how it was paid.',
  },
  {
    target: guideTarget(CREDIT_MARKS.ledger),
    title: 'Ledger',
    body: 'Every charge and payment for this party, with the balance after each one.',
  },
];
