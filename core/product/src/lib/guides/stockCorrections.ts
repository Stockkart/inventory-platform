/** Stock corrections tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const STOCK_CORRECTIONS_GUIDE_ID = 'stock-corrections';

export const STOCK_CORRECTIONS_MARKS = {
  tabs: 'stock-corrections.tabs',
  source: 'stock-corrections.source',
  search: 'stock-corrections.search',
  countList: 'stock-corrections.count-list',
  send: 'stock-corrections.send',
  pending: 'stock-corrections.pending',
  history: 'stock-corrections.history',
} as const;

export function stockCorrectionsGuideSteps(page: {
  showTab: (tab: 'workbench' | 'history') => void;
}): PageGuideStep[] {
  return [
    {
      target: guideTarget(STOCK_CORRECTIONS_MARKS.tabs),
      title: 'Count your stock',
      body: 'Workbench is where you count and fix stock. History lists corrections already approved or rejected.',
      prepare: () => page.showTab('workbench'),
    },
    {
      target: guideTarget(STOCK_CORRECTIONS_MARKS.source),
      title: 'What to count',
      body: 'Count by product, or pick a purchase bill to count everything that came on it.',
    },
    {
      target: guideTarget(STOCK_CORRECTIONS_MARKS.search),
      title: 'Find it',
      body: 'Search by name, barcode or batch and add lots to the count list. Search with nothing typed to see the latest lots.',
    },
    {
      target: guideTarget(STOCK_CORRECTIONS_MARKS.countList),
      title: 'The count list',
      body: 'Print it, count the shelf, then type what you counted. Change and Impact show the difference in units and money.',
    },
    {
      target: guideTarget(STOCK_CORRECTIONS_MARKS.send),
      title: 'Send for approval',
      body: 'Only lines that differ are sent. Stock does not change until they are approved.',
    },
    {
      target: guideTarget(STOCK_CORRECTIONS_MARKS.pending),
      title: 'Pending approvals',
      body: 'The owner or a manager approves or rejects each line. Only approved lines change the stock.',
    },
    {
      target: guideTarget(STOCK_CORRECTIONS_MARKS.history),
      title: 'Correction history',
      body: 'Every finished correction and its net loss or gain. Losses count at cost, extras at selling price.',
      prepare: () => page.showTab('history'),
    },
  ];
}
