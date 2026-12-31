import { isHrShop } from '@inventory-platform/contracts';
import type { OnboardingStep } from '@inventory-platform/user/types';

const STEPS: OnboardingStep[] = [
  'name',
  'vertical',
  'shopType',
  'tagline',
  'contactPhone',
  'contactEmail',
  'location',
  'businessDetails',
  'referral',
  'invoiceNumbering',
];

/** Steps about selling and bills, which an HR-only shop has none of. */
const SELLING_STEPS: OnboardingStep[] = ['shopType', 'tagline', 'invoiceNumbering'];

export function onboardingSteps(verticalId: string): OnboardingStep[] {
  return isHrShop(verticalId) ? STEPS.filter((step) => !SELLING_STEPS.includes(step)) : STEPS;
}
