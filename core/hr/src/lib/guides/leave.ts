/** Leave tour: Requests, then Balances, each tab opened in turn (spec guided-tour, wave 4). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import { tabListTarget } from './shared';

export const HR_LEAVE_GUIDE_ID = 'hr-leave';

export const HR_LEAVE_MARKS = {
  tabs: 'hr-leave.tabs',
  status: 'hr-leave.status',
  record: 'hr-leave.record',
  requests: 'hr-leave.requests',
  balances: 'hr-leave.balances',
  year: 'hr-leave.year',
  types: 'hr-leave.types',
} as const;

export function hrLeaveGuideSteps(page: {
  showTab: (tab: 'requests' | 'balances') => void;
}): PageGuideStep[] {
  const requests = () => page.showTab('requests');
  const balances = () => page.showTab('balances');
  return [
    {
      target: tabListTarget(HR_LEAVE_MARKS.tabs),
      title: 'Requests and balances',
      body: 'Requests holds leave asked for or recorded. Balances shows the days each person has left.',
      prepare: requests,
    },
    {
      target: guideTarget(HR_LEAVE_MARKS.status),
      title: 'Pending first',
      body: 'Requests waiting for your decision show first. Switch to see approved, rejected, cancelled or all.',
      prepare: requests,
    },
    {
      target: guideTarget(HR_LEAVE_MARKS.requests),
      title: 'Decide requests',
      body: 'Approve or reject a pending request, or cancel leave no longer needed. Days shows how many it counts.',
      prepare: requests,
    },
    {
      target: guideTarget(HR_LEAVE_MARKS.record),
      title: 'Record leave',
      body: 'Enter leave for someone yourself, for example when they phone in sick.',
      prepare: requests,
    },
    {
      target: guideTarget(HR_LEAVE_MARKS.balances),
      title: 'Balances',
      body: 'Quota is the days allowed this leave year, Used is what was taken and Available is what is left.',
      prepare: balances,
    },
    {
      target: guideTarget(HR_LEAVE_MARKS.year),
      title: 'Year and download',
      body: 'Pick another leave year, or download the balances as Excel.',
      prepare: balances,
    },
    {
      target: guideTarget(HR_LEAVE_MARKS.types),
      title: 'Leave types',
      body: 'Kinds of leave and their yearly days are set in HR settings.',
      prepare: requests,
    },
  ];
}
