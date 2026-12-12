/**
 * The Dashboard (Overview) tour (spec guided-tour, wave 1). It also explains the parts of the
 * dashboard frame every page shares: the menu, "Search pages" and the header tools.
 */
import { SHELL_GUIDE_MARKS, guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const OVERVIEW_GUIDE_ID = 'overview';

export const OVERVIEW_MARKS = {
  metrics: 'overview.metrics',
  actions: 'overview.actions',
  insights: 'overview.insights',
  revenue: 'overview.revenue',
} as const;

export const OVERVIEW_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget('get-started'),
    title: 'Get started',
    body: 'New shop? These four steps get you going. Each one ticks itself when it is done.',
  },
  {
    target: guideTarget(OVERVIEW_MARKS.metrics),
    title: 'Today at a glance',
    body: 'Your products, today’s sales and orders, and items running low. The arrow shows the change from yesterday.',
  },
  {
    target: guideTarget(OVERVIEW_MARKS.actions),
    title: 'Quick actions',
    body: 'Jump straight to adding stock, finding a product, selling, or your sales charts.',
  },
  {
    target: guideTarget(OVERVIEW_MARKS.insights),
    title: 'Product insights',
    body: 'How many products you have, how many you added today and this week, and how many are out of stock.',
  },
  {
    target: guideTarget(OVERVIEW_MARKS.revenue),
    title: 'Sales totals',
    body: 'What you sold today, yesterday, this week and this month.',
  },
  {
    target: guideTarget(SHELL_GUIDE_MARKS.menu),
    title: 'Every page is here',
    body: 'Selling and stock are under Products & Sales. Open a group to see its pages.',
  },
  {
    target: guideTarget(SHELL_GUIDE_MARKS.pageSearch),
    title: 'Find a page fast',
    body: 'Type a page name and press Enter to open it. Ctrl+K does the same from anywhere.',
  },
  {
    target: guideTarget(SHELL_GUIDE_MARKS.tools),
    title: 'Help and tools',
    body: 'Help for this page (its tour and videos), alerts, a calculator, all keyboard shortcuts, and full screen.',
  },
];
