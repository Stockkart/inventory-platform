/**
 * Analytics tour: one step per tab, each opened in turn (spec guided-tour, wave 3). The product
 * module's `pageGuides.test.ts` checks it (this module has no test runner).
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import type { AnalyticsTabId } from '../ui/AnalyticsTabs';

export const ANALYTICS_GUIDE_ID = 'analytics';

export const ANALYTICS_MARKS = {
  tabs: 'analytics.tabs',
  filters: 'analytics.filters',
  panel: 'analytics.panel',
} as const;

/** The open tab's content: one mark for all tabs, told apart by the tab id next to it. */
export function analyticsPanelTarget(tabId: AnalyticsTabId): string {
  return `${guideTarget(ANALYTICS_MARKS.panel)}[data-analytics-tab="${tabId}"]`;
}

export function analyticsGuideSteps(page: {
  showTab: (tab: AnalyticsTabId) => void;
}): PageGuideStep[] {
  return [
    {
      target: guideTarget(ANALYTICS_MARKS.tabs),
      title: 'Six views',
      body: 'Sales, profit, stock, vendors, customers and single products. Each tab has its own dates and filters.',
      prepare: () => page.showTab('sales'),
    },
    {
      target: guideTarget(ANALYTICS_MARKS.filters),
      title: 'Choose dates',
      body: 'Pick the dates, how to group and how many top items to show. Tick Compare to see the period before, then Apply Filters.',
      prepare: () => page.showTab('sales'),
    },
    {
      target: analyticsPanelTarget('sales'),
      title: 'Sales',
      body: 'Revenue, tax, discounts and average bill for your dates, with a trend chart and your top sellers.',
      prepare: () => page.showTab('sales'),
    },
    {
      target: analyticsPanelTarget('profit'),
      title: 'Profit',
      body: 'What you earned after cost and your margin. Set a margin to list the products that sell below it.',
      prepare: () => page.showTab('profit'),
    },
    {
      target: analyticsPanelTarget('inventory'),
      title: 'Stock',
      body: 'What your stock is worth, how fast it sells, what is low or dead, and lots that expire soon.',
      prepare: () => page.showTab('inventory'),
    },
    {
      target: analyticsPanelTarget('vendors'),
      title: 'Vendors',
      body: 'Sales, unsold and expired stock per supplier, and how much you depend on each one.',
      prepare: () => page.showTab('vendors'),
    },
    {
      target: analyticsPanelTarget('customers'),
      title: 'Customers',
      body: 'New and returning customers, what each spends and how often, and your top buyers.',
      prepare: () => page.showTab('customers'),
    },
    {
      target: analyticsPanelTarget('products'),
      title: 'One product',
      body: 'Pick a product to see its sales over time and who buys it.',
      prepare: () => page.showTab('products'),
    },
  ];
}
