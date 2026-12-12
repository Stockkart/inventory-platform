/** Barcodes tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const BARCODES_GUIDE_ID = 'barcodes';

export const BARCODES_MARKS = {
  create: 'barcodes.create',
  find: 'barcodes.find',
  print: 'barcodes.print',
  table: 'barcodes.table',
} as const;

export const BARCODES_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(BARCODES_MARKS.create),
    title: 'Make new barcodes',
    body: 'Say how many you need and, if you like, a batch name such as Shelf A. Generate makes them and ticks them for printing.',
  },
  {
    target: guideTarget(BARCODES_MARKS.find),
    title: 'Find codes',
    body: 'Show all, unused or attached codes, or search by code or label.',
  },
  {
    target: guideTarget(BARCODES_MARKS.print),
    title: 'Print stickers',
    body: 'Tick the codes you want, then print. Stickers use your shop’s label size, and you choose how many copies.',
  },
  {
    target: guideTarget(BARCODES_MARKS.table),
    title: 'Your codes',
    body: 'Unused codes are not on a product yet; press Attach to link one. Attached codes are already in use.',
  },
];
