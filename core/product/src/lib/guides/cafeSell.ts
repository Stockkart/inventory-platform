/**
 * Cafe Sell tour (spec guided-tour, wave 5): the same page as Scan & Sell, in its cafe layout,
 * with its own tour. Open orders, search and customer are the parts Scan & Sell already marks.
 * On a phone the menu and the order take turns, so each step shows its side first.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import { SCAN_SELL_MARKS } from './scanSell';

export const CAFE_SELL_GUIDE_ID = 'cafe-sell';

export const CAFE_SELL_MARKS = {
  panes: 'cafe-sell.panes',
  menu: 'cafe-sell.menu',
  order: 'cafe-sell.order',
  kot: 'cafe-sell.kot',
  checkout: 'cafe-sell.checkout',
} as const;

/** Marks of the Scan & Sell layout that the cafe layout shares. */
export const CAFE_SELL_SHARED_MARKS = [
  SCAN_SELL_MARKS.bills,
  SCAN_SELL_MARKS.search,
  SCAN_SELL_MARKS.customer,
] as const;

export function cafeSellGuideSteps(page: {
  showPane: (pane: 'menu' | 'order') => void;
}): PageGuideStep[] {
  const menu = () => page.showPane('menu');
  const order = () => page.showPane('order');
  return [
    {
      target: guideTarget(SCAN_SELL_MARKS.bills),
      title: 'Open orders',
      body: 'Keep several orders open at once, one per table or token. Pick one to carry on, or + New for another.',
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.panes),
      title: 'Menu or order',
      body: 'On a phone the menu and the order take turns. Switch here; the number shows the items on the order.',
    },
    {
      target: guideTarget(SCAN_SELL_MARKS.search),
      title: 'Find an item',
      body: 'Type to narrow the menu. Press Enter to search all your stock for something else to sell.',
      prepare: menu,
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.menu),
      title: 'Tap to add',
      body: 'Tap a dish or drink to add it. Items with sizes ask for the portion first, and Direct stock sells ready-made items.',
      prepare: menu,
    },
    {
      target: guideTarget(SCAN_SELL_MARKS.customer),
      title: 'Customer',
      body: 'Pick a regular customer, or leave it as Guest.',
      prepare: order,
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.order),
      title: 'Current order',
      body: 'Everything on this order. Change quantities here; Sent shows what the kitchen already has.',
      prepare: order,
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.kot),
      title: 'Print KOT',
      body: 'Sends the new items to the kitchen as a ticket (KOT). Items sent before are not printed again.',
      prepare: order,
    },
    {
      target: guideTarget(CAFE_SELL_MARKS.checkout),
      title: 'Total and payment',
      body: 'Subtotal, tax and total so far. Process Payment goes on to take payment; Clear Cart empties the order.',
      prepare: order,
    },
  ];
}
