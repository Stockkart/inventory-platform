/** Referrals & Wallet tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const REFERRALS_GUIDE_ID = 'referrals';

export const REFERRALS_MARKS = {
  code: 'referrals.code',
  figures: 'referrals.figures',
  rewards: 'referrals.rewards',
  wallet: 'referrals.wallet',
} as const;

export const REFERRALS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(REFERRALS_MARKS.code),
    title: 'Your referral code',
    body: 'Share it with other shop owners. Copy the code, or copy a sign-up link that already has it.',
  },
  {
    target: guideTarget(REFERRALS_MARKS.figures),
    title: 'Your referrals',
    body: 'Shops that signed up with your code, those still in review, and the rewards you have earned.',
  },
  {
    target: guideTarget(REFERRALS_MARKS.rewards),
    title: 'Rewards',
    body: 'You earn wallet credit when a shop you referred buys a plan. It is taken back if they get a refund.',
  },
  {
    target: guideTarget(REFERRALS_MARKS.wallet),
    title: 'Wallet',
    body: 'Your credit, what is held for an open order, and every change. It comes off your next plan payment by itself.',
  },
];
