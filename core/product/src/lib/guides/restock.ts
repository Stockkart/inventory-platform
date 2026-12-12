/** Restock tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const RESTOCK_GUIDE_ID = 'restock';

export const RESTOCK_MARKS = {
  period: 'restock.period',
  show: 'restock.show',
  tiles: 'restock.tiles',
  list: 'restock.list',
  send: 'restock.send',
} as const;

export const RESTOCK_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(RESTOCK_MARKS.period),
    title: 'How long should it last',
    body: 'Pick 7, 15, 30 or 60 days, or your own number. Every quantity below changes to match.',
  },
  {
    target: guideTarget(RESTOCK_MARKS.show),
    title: 'What to show',
    body: 'To buy is low or out, Out of stock is selling with none left, and New products are too new to judge. Search or pick a vendor to narrow it.',
  },
  {
    target: guideTarget(RESTOCK_MARKS.tiles),
    title: 'The whole order',
    body: 'Products to buy, those already out of stock, the order’s value at your last purchase price, and the vendors involved.',
  },
  {
    target: guideTarget(RESTOCK_MARKS.list),
    title: 'Products to buy',
    body: 'Grouped by vendor. Buy is the suggested quantity in whole packs and Lasts is days of stock left. Open a product to see how it is worked out.',
  },
  {
    target: guideTarget(RESTOCK_MARKS.send),
    title: 'Send the order',
    body: 'Copy puts this vendor’s order in a message you can paste; Print order prints it.',
  },
];
