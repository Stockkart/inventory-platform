import { describe, expect, it } from 'vitest';
import { onboardingSteps } from './onboardingSteps';

const ALL = [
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

describe('onboardingSteps', () => {
  it('asks an HR shop nothing about selling', () => {
    expect(onboardingSteps('hr')).toEqual([
      'name',
      'vertical',
      'contactPhone',
      'contactEmail',
      'location',
      'businessDetails',
      'referral',
    ]);
  });

  it('keeps every step for other business types', () => {
    for (const verticalId of ['medical', 'cafe', 'sports', '']) {
      expect(onboardingSteps(verticalId), verticalId).toEqual(ALL);
    }
  });
});
