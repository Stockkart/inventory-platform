/** Advances tour (spec guided-tour, wave 4). Points at Give advance, never opens it. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_ADVANCES_GUIDE_ID = 'hr-advances';

export const HR_ADVANCES_MARKS = {
  give: 'hr-advances.give',
  filter: 'hr-advances.filter',
  list: 'hr-advances.list',
} as const;

export const HR_ADVANCES_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_ADVANCES_MARKS.give),
    title: 'Give advance',
    body: 'Record money paid to someone before payday, and how much to take back from each month’s pay.',
  },
  {
    target: guideTarget(HR_ADVANCES_MARKS.filter),
    title: 'One person',
    body: 'Pick an employee to see only their advances. Show everyone clears it.',
  },
  {
    target: guideTarget(HR_ADVANCES_MARKS.list),
    title: 'Advances',
    body: 'The monthly cut comes off pay when a month is finalised. Statement shows each cut, and Cancel works only before any is taken.',
  },
];
