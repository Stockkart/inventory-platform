/** Inventory Low Alert tour (spec guided-tour, wave 3). Points at the row buttons, never opens them. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const INVENTORY_ALERT_GUIDE_ID = 'inventory-alert';

export const INVENTORY_ALERT_MARKS = {
  summary: 'inventory-alert.summary',
  list: 'inventory-alert.list',
  rowActions: 'inventory-alert.row-actions',
} as const;

export const INVENTORY_ALERT_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(INVENTORY_ALERT_MARKS.summary),
    title: 'What needs reordering',
    body: 'Products at or below the stock level you set for them. The line on top counts how many are critical or low.',
  },
  {
    target: guideTarget(INVENTORY_ALERT_MARKS.list),
    title: 'Low stock list',
    body: 'Critical means half that level or less. Level shows the stock left as a share of it.',
  },
  {
    target: guideTarget(INVENTORY_ALERT_MARKS.rowActions),
    title: 'Details and level',
    body: 'Details opens the product’s full record. Threshold changes the stock level that raises the alert.',
  },
];
