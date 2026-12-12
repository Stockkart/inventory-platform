/** Checkout tour (spec guided-tour, wave 1). Replay only: a bill is always in progress here. */
import { PAGE_KEYS_GUIDE, guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const CHECKOUT_GUIDE_ID = 'checkout';

export const CHECKOUT_MARKS = {
  details: 'checkout.details',
  items: 'checkout.items',
  summary: 'checkout.summary',
  payment: 'checkout.payment',
  complete: 'checkout.complete',
  back: 'checkout.back',
} as const;

export const CHECKOUT_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(CHECKOUT_MARKS.details),
    title: 'The bill',
    body: 'Bill number, customer and status. Pending means it is waiting for payment; it turns Completed when you finish.',
  },
  {
    target: guideTarget(CHECKOUT_MARKS.items),
    title: 'What they are buying',
    body: 'Each line with its price, discount and tax. To change an item, go back to selling.',
  },
  {
    target: guideTarget(CHECKOUT_MARKS.summary),
    title: 'Totals',
    body: 'Subtotal, tax and the grand total to collect. Add a delivery or other charge here before you finish.',
  },
  {
    target: guideTarget(CHECKOUT_MARKS.payment),
    title: 'How they paid',
    body: 'Pick cash, online, credit or a mix; keys 1 to 6 pick one. With part credit, enter what they paid now and the rest goes on their credit.',
  },
  {
    target: guideTarget(CHECKOUT_MARKS.complete),
    title: 'Finish the sale',
    body: 'Saves the payment and completes the bill, ready to print. Enter or F10 does it from the keyboard.',
  },
  {
    target: guideTarget(CHECKOUT_MARKS.back),
    title: 'Back to the bill',
    body: 'Need to add or remove an item? Go back to selling. Esc does the same.',
  },
  {
    target: guideTarget(PAGE_KEYS_GUIDE),
    title: 'Keys for this page',
    body: 'Pick the payment and finish the sale without the mouse.',
  },
];
