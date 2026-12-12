/**
 * Sell estimate workspace tour (spec guided-tour, wave 6): Scan & Sell in estimate mode, medical
 * layout. Search, lines, customer and totals are the parts Scan & Sell already marks. Lock and
 * Convert save straight away, so they are only pointed at.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import { SCAN_SELL_MARKS } from './scanSell';

export const ESTIMATE_WORKSPACE_GUIDE_ID = 'estimate-workspace';

export const ESTIMATE_WORKSPACE_MARKS = {
  status: 'estimate-workspace.status',
  lock: 'estimate-workspace.lock',
  print: 'estimate-workspace.print',
  convert: 'estimate-workspace.convert',
  all: 'estimate-workspace.all',
} as const;

/** Marks of the Scan & Sell layout that the estimate workspace shares. */
export const ESTIMATE_WORKSPACE_SHARED_MARKS = [
  SCAN_SELL_MARKS.search,
  SCAN_SELL_MARKS.bill,
  SCAN_SELL_MARKS.customer,
  SCAN_SELL_MARKS.totals,
] as const;

export const ESTIMATE_WORKSPACE_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ESTIMATE_WORKSPACE_MARKS.status),
    title: 'This estimate',
    body: 'Its number and state. An open estimate can still change; a locked one is final and can be printed.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.search),
    title: 'Add items',
    body: 'Scan or search products to add them, as on Scan & Sell. An estimate does not touch your stock.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.bill),
    title: 'The items',
    body: 'Change the quantity or the price on each line. These are the prices the customer sees.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.customer),
    title: 'Customer',
    body: 'Who the quote is for.',
  },
  {
    target: guideTarget(SCAN_SELL_MARKS.totals),
    title: 'Totals',
    body: 'Subtotal, tax and total, with any delivery or other charge.',
  },
  {
    target: guideTarget(ESTIMATE_WORKSPACE_MARKS.lock),
    title: 'Lock estimate',
    body: 'Makes the estimate final so it can be printed. It saves straight away.',
  },
  {
    target: guideTarget(ESTIMATE_WORKSPACE_MARKS.print),
    title: 'Print estimate',
    body: 'Print or share a locked estimate for the customer.',
  },
  {
    target: guideTarget(ESTIMATE_WORKSPACE_MARKS.convert),
    title: 'Convert to invoice',
    body: 'Turns a REGULAR estimate into a real bill and takes the stock. BASIC estimates can only be locked and printed.',
  },
  {
    target: guideTarget(ESTIMATE_WORKSPACE_MARKS.all),
    title: 'All estimates',
    body: 'Back to the list of every estimate.',
  },
];
