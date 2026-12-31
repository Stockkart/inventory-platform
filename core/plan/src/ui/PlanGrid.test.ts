import { describe, expect, it } from 'vitest';
import type { PlanResponse } from '@inventory-platform/plan/types';
import { buildPlanFeatures } from './PlanGrid';
import { CORE_FEATURES } from './planPricing';

function plan(overrides: Partial<PlanResponse>): PlanResponse {
  return {
    id: 'p',
    planName: 'Plan',
    price: 0,
    arcPrice: 9999,
    billingLimit: null,
    billCountLimit: null,
    smsLimit: null,
    whatsappLimit: null,
    userLimit: null,
    unlimited: false,
    linkedId: null,
    bestFor: null,
    ...overrides,
  };
}

const CORE = CORE_FEATURES.map((core) => ({ label: core.label }));

describe('buildPlanFeatures', () => {
  it('tags SMS and WhatsApp allowances and MARKETING coming soon', () => {
    const lines = buildPlanFeatures(
      plan({ smsLimit: 250, whatsappLimit: 250, userLimit: 2, features: ['MARKETING'] }),
    );
    expect(lines).toEqual([
      { label: 'Unlimited billing' },
      { label: 'Unlimited bills' },
      { label: '250 SMS/month', comingSoon: true },
      { label: '250 WhatsApp/month', comingSoon: true },
      { label: '2 users' },
      ...CORE,
      { label: 'SMS / WhatsApp marketing', comingSoon: true },
    ]);
  });

  it('does not tag a plan with no SMS or WhatsApp', () => {
    expect(buildPlanFeatures(plan({ smsLimit: 0, whatsappLimit: 0, billCountLimit: 300 }))).toEqual(
      [
        { label: 'Unlimited billing' },
        { label: '300 bills/month' },
        { label: 'No SMS' },
        { label: 'No WhatsApp' },
        ...CORE,
      ],
    );
  });

  it('lists the limits, every billing & stock feature and the included gated features', () => {
    const lines = buildPlanFeatures(
      plan({
        code: 'STARTER',
        billingLimit: 150000,
        billingLimitLabel: '₹1.5L',
        smsLimit: 100,
        whatsappLimit: 100,
        userLimit: 2,
        roleLimit: 2,
        ocrLimit: 100,
        attendanceUserLimit: 5,
        features: ['BIOMETRIC_ATTENDANCE', 'CREDIT_BALANCE'],
      }),
    );
    expect(lines).toEqual([
      { label: 'Billing cap ₹1.5L/month' },
      { label: 'Unlimited bills' },
      { label: '100 SMS/month', comingSoon: true },
      { label: '100 WhatsApp/month', comingSoon: true },
      { label: '2 users' },
      { label: '2 staff roles' },
      { label: '100 OCR invoices/month' },
      ...CORE,
      { label: 'Customer credit balance' },
      { label: 'Biometric attendance (up to 5 users)' },
    ]);
  });

  it('keeps users, OCR and features on an unlimited plan', () => {
    expect(
      buildPlanFeatures(
        plan({ unlimited: true, code: 'ENT', ocrLimit: 500, features: ['SALARY'] }),
      ),
    ).toEqual([
      { label: 'Unlimited billing' },
      { label: 'Unlimited bills' },
      { label: 'Unlimited SMS', comingSoon: true },
      { label: 'Unlimited WhatsApp', comingSoon: true },
      { label: 'Unlimited users' },
      { label: '500 OCR invoices/month' },
      ...CORE,
      { label: 'Staff salary' },
    ]);
  });

  it('lists only what an HR plan gives, not billing or stock', () => {
    const hr = { code: 'HR_A', verticalId: 'hr', features: ['BIOMETRIC_ATTENDANCE' as const] };
    expect(buildPlanFeatures(plan({ ...hr, staffLimit: 3, smsLimit: 0, ocrLimit: 0 }))).toEqual([
      { label: '3 staff included, plus the owner' },
      { label: 'Unlimited users' },
      { label: 'Biometric attendance' },
    ]);
    expect(buildPlanFeatures(plan(hr))[0]).toEqual({ label: 'Unlimited staff' });
  });
});
