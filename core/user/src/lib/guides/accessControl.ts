/** Access control tour (spec guided-tour, wave 6). Points at the switches, never changes them. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ACCESS_CONTROL_GUIDE_ID = 'access-control';

export const ACCESS_CONTROL_MARKS = {
  policy: 'access-control.policy',
  fields: 'access-control.fields',
  modules: 'access-control.modules',
} as const;

export const ACCESS_CONTROL_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ACCESS_CONTROL_MARKS.modules),
    title: 'Who can open what',
    body: 'Switch modules on or off for each person, then press Save on their row. Owners always keep everything.',
  },
  {
    target: guideTarget(ACCESS_CONTROL_MARKS.policy),
    title: 'Product editing',
    body: 'Full edit lets anyone with Product Search change products. Permission-based lets you pick fields per person; it saves when you choose.',
  },
  {
    target: guideTarget(ACCESS_CONTROL_MARKS.fields),
    title: 'Field access',
    body: 'Pick a member, switch on the fields they may change, then press Save fields.',
  },
];
