/**
 * Cafe estimate tour (spec guided-tour, after wave 6): the estimate workspace in the cafe layout.
 * It shares the cafe Sell marks (panes, menu, order, checkout bar), Scan & Sell's search and
 * customer, and the estimate number and All estimates marks; its own marks are the estimate
 * buttons in the cafe checkout bar. Lock and Convert save straight away, so they are only
 * pointed at.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import { CAFE_SELL_MARKS } from './cafeSell';
import { ESTIMATE_WORKSPACE_MARKS } from './estimateWorkspace';
import { SCAN_SELL_MARKS } from './scanSell';

export const CAFE_ESTIMATE_GUIDE_ID = 'cafe-estimate';

export const CAFE_ESTIMATE_MARKS = {
  lock: 'cafe-estimate.lock',
  print: 'cafe-estimate.print',
  convert: 'cafe-estimate.convert',
} as const;

/** Marks of the other Sell layouts that the cafe estimate shares. */
export const CAFE_ESTIMATE_SHARED_MARKS = [
  ESTIMATE_WORKSPACE_MARKS.status,
  ESTIMATE_WORKSPACE_MARKS.all,
  CAFE_SELL_MARKS.panes,
  CAFE_SELL_MARKS.menu,
  CAFE_SELL_MARKS.order,
  SCAN_SELL_MARKS.search,
  SCAN_SELL_MARKS.customer,
] as const;

export function cafeEstimateGuideSteps(page: {
  showPane: (pane: 'menu' | 'order') => void;
}): PageGuideStep[] {
  const menu = () => page.showPane('menu');
  const order = () => page.showPane('order');
  return [
    {
      target: guideTarget(ESTIMATE_WORKSPACE_MARKS.status),
      title: 'This estimate',
      body: 'Its number and state. An open estimate can still change; a locked one is final and can be printed.',
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.panes),
      title: 'Menu or order',
      body: 'On a phone the menu and the quote take turns. Switch here.',
    },
    {
      target: guideTarget(SCAN_SELL_MARKS.search),
      title: 'Find an item',
      body: 'Type to narrow the menu. Press Enter to search all your stock.',
      prepare: menu,
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.menu),
      title: 'Tap to add',
      body: 'Tap a dish or drink to add it to the quote. An estimate uses up no stock and sends nothing to the kitchen.',
      prepare: menu,
    },
    {
      target: guideTarget(SCAN_SELL_MARKS.customer),
      title: 'Customer',
      body: 'Who the quote is for.',
      prepare: order,
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.order),
      title: 'The quote',
      body: 'Everything on this estimate. Change quantities here.',
      prepare: order,
    },
    {
      target: guideTarget(CAFE_ESTIMATE_MARKS.lock),
      title: 'Lock estimate',
      body: 'Makes the estimate final so it can be printed. It saves straight away.',
      prepare: order,
    },
    {
      target: guideTarget(CAFE_ESTIMATE_MARKS.print),
      title: 'Print',
      body: 'Print or share a locked estimate for the customer.',
      prepare: order,
    },
    {
      target: guideTarget(CAFE_ESTIMATE_MARKS.convert),
      title: 'Convert to invoice',
      body: 'Turns a REGULAR estimate into a real bill and takes the stock. BASIC estimates can only be locked and printed.',
      prepare: order,
    },
    {
      target: guideTarget(ESTIMATE_WORKSPACE_MARKS.all),
      title: 'All estimates',
      body: 'Back to the list of every estimate.',
    },
  ];
}
