/** Employees tour (spec guided-tour, wave 4). Points at Add employee, never opens it. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import { tabListTarget } from './shared';

export const HR_EMPLOYEES_GUIDE_ID = 'hr-employees';

export const HR_EMPLOYEES_MARKS = {
  add: 'hr-employees.add',
  getStarted: 'hr-employees.get-started',
  tabs: 'hr-employees.tabs',
  search: 'hr-employees.search',
  filters: 'hr-employees.filters',
  list: 'hr-employees.list',
} as const;

export function hrEmployeesGuideSteps(page: { showList: () => void }): PageGuideStep[] {
  return [
    {
      target: guideTarget(HR_EMPLOYEES_MARKS.getStarted),
      title: 'Get started with HR',
      body: 'Three steps in order: set your working rules, add your staff, then mark attendance.',
    },
    {
      target: guideTarget(HR_EMPLOYEES_MARKS.add),
      title: 'Add employee',
      body: 'Add someone who works here, with or without a login of their own.',
    },
    {
      target: tabListTarget(HR_EMPLOYEES_MARKS.tabs),
      title: 'Join requests',
      body: 'People who ask to join from the Stockkart Team app wait under Join requests for you to approve.',
      prepare: page.showList,
    },
    {
      target: guideTarget(HR_EMPLOYEES_MARKS.search),
      title: 'Find someone',
      body: 'Search by name, code or phone, then press Search.',
      prepare: page.showList,
    },
    {
      target: guideTarget(HR_EMPLOYEES_MARKS.filters),
      title: 'Filters',
      body: 'Show active or exited staff, one job title, or who has paired the attendance app. Active staff show first.',
      prepare: page.showList,
    },
    {
      target: guideTarget(HR_EMPLOYEES_MARKS.list),
      title: 'Your staff',
      body: 'Login Linked means they sign in themselves, and App paired means their phone checks in. Click a name to open their page.',
      prepare: page.showList,
    },
  ];
}
