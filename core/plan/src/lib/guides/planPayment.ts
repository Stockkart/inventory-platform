/** Payment tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const PLAN_PAYMENT_GUIDE_ID = 'plan-payment';

export const PLAN_PAYMENT_MARKS = {
  plan: 'plan-payment.plan',
  extras: 'plan-payment.extras',
  summary: 'plan-payment.summary',
  pay: 'plan-payment.pay',
  past: 'plan-payment.past',
} as const;

export const PLAN_PAYMENT_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(PLAN_PAYMENT_MARKS.plan),
    title: 'What you are buying',
    body: 'The plan you picked and its yearly price.',
  },
  {
    target: guideTarget(PLAN_PAYMENT_MARKS.extras),
    title: 'Add-ons and vouchers',
    body: 'Add extras for this plan, or enter a voucher code and press Apply.',
  },
  {
    target: guideTarget(PLAN_PAYMENT_MARKS.summary),
    title: 'Order summary',
    body: 'The amount to pay, after any voucher. Wallet credit from referrals is taken off for you.',
  },
  {
    target: guideTarget(PLAN_PAYMENT_MARKS.pay),
    title: 'Pay',
    body: 'Tick the terms, then pay by UPI, card or net banking through Razorpay. Payments are final.',
  },
  {
    target: guideTarget(PLAN_PAYMENT_MARKS.past),
    title: 'Past purchases',
    body: 'Your earlier plan and add-on purchases.',
  },
];
