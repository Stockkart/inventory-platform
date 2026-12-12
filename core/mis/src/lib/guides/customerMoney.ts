/** Customer MIS tour: both tabs, each opened in turn (spec guided-tour, wave 3). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const MIS_CUSTOMER_MONEY_GUIDE_ID = 'mis-customer-money';

export const MIS_CUSTOMER_MONEY_MARKS = {
  period: 'mis-customer-money.period',
  tabs: 'mis-customer-money.tabs',
  filters: 'mis-customer-money.filters',
  types: 'mis-customer-money.types',
  export: 'mis-customer-money.export',
  money: 'mis-customer-money.money',
  sales: 'mis-customer-money.sales',
} as const;

export function misCustomerMoneyGuideSteps(page: {
  showTab: (tab: 'money' | 'sales') => void;
}): PageGuideStep[] {
  const money = () => page.showTab('money');
  return [
    {
      target: guideTarget(MIS_CUSTOMER_MONEY_MARKS.period),
      title: 'Pick a period',
      body: 'Today, this week or this month in one tap. Custom lets you type your own dates.',
      prepare: money,
    },
    {
      target: guideTarget(MIS_CUSTOMER_MONEY_MARKS.tabs),
      title: 'Two views',
      body: 'Customer money lists every sale, collection and refund. Sales shows your takings day by day.',
      prepare: money,
    },
    {
      target: guideTarget(MIS_CUSTOMER_MONEY_MARKS.filters),
      title: 'Filter and search',
      body: 'Set the dates, pick a money type such as only credit, or search a customer or bill number. Then press Search.',
      prepare: money,
    },
    {
      target: guideTarget(MIS_CUSTOMER_MONEY_MARKS.types),
      title: 'Kinds of entries',
      body: 'Untick sales, collections, refunds or the others to leave them out of the list.',
      prepare: money,
    },
    {
      target: guideTarget(MIS_CUSTOMER_MONEY_MARKS.export),
      title: 'Download',
      body: 'Save the open view as Excel or PDF, for your accountant or your records.',
      prepare: money,
    },
    {
      target: guideTarget(MIS_CUSTOMER_MONEY_MARKS.money),
      title: 'Customer money',
      body: 'Cash, online and credit taken in this period and what customers owe today. Then one line per transaction.',
      prepare: money,
    },
    {
      target: guideTarget(MIS_CUSTOMER_MONEY_MARKS.sales),
      title: 'Daily sales',
      body: 'Net sales, gross, profit and orders for the period, then one line per day with how customers paid.',
      prepare: () => page.showTab('sales'),
    },
  ];
}
