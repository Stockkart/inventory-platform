/** My Plan tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const PLAN_STATUS_GUIDE_ID = 'plan-status';

export const PLAN_STATUS_MARKS = {
  current: 'plan-status.current',
  usage: 'plan-status.usage',
  features: 'plan-status.features',
  addons: 'plan-status.addons',
  plans: 'plan-status.plans',
} as const;

export const planStatusGuideSteps = (hrShop: boolean): PageGuideStep[] => [
  {
    target: guideTarget(PLAN_STATUS_MARKS.current),
    title: 'Your plan',
    body: 'Your plan, whether it is active, and when it renews or ends.',
  },
  {
    target: guideTarget(PLAN_STATUS_MARKS.usage),
    title: hrShop ? 'Usage' : 'This month',
    body: hrShop
      ? 'Staff and users against your plan’s limits. A card turns red when you reach its limit.'
      : 'Bills, users and invoice scans used against your plan’s limits. A card turns red when you reach its limit.',
  },
  {
    target: guideTarget(PLAN_STATUS_MARKS.features),
    title: 'What is included',
    body: 'A tick means it is in your plan; a lock means a bigger plan has it.',
  },
  {
    target: guideTarget(PLAN_STATUS_MARKS.addons),
    title: 'Add-ons',
    body: hrShop
      ? 'Buy extra staff for your current plan without changing it.'
      : 'Buy extra users, modules or invoice scans for your current plan without changing it.',
  },
  {
    target: guideTarget(PLAN_STATUS_MARKS.plans),
    title: 'Plans',
    body: 'Compare plans and pick one to upgrade or renew. You pay on the next page.',
  },
];
