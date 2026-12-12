/**
 * Import tour (spec guided-tour, wave 5). On a first visit only the file picker is on the page;
 * the review, vendor and import steps show when the tour is replayed after a sheet is read.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const IMPORT_GUIDE_ID = 'import';

export const IMPORT_MARKS = {
  picker: 'import.picker',
  parse: 'import.parse',
  review: 'import.review',
  vendor: 'import.vendor',
  submit: 'import.submit',
} as const;

export const IMPORT_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(IMPORT_MARKS.picker),
    title: 'Choose your Excel file',
    body: 'Pick your stock list as an .xls or .xlsx file under 10 MB. Columns are read from their headings, like Name, Qty and MRP.',
  },
  {
    target: guideTarget(IMPORT_MARKS.parse),
    title: 'Read the sheet',
    body: 'Parse Sheet reads the file into a table so you can check it. Nothing is saved yet.',
  },
  {
    target: guideTarget(IMPORT_MARKS.review),
    title: 'Check and fix',
    body: 'Click any cell to correct it. Every row needs a name and a count above 0.',
  },
  {
    target: guideTarget(IMPORT_MARKS.vendor),
    title: 'Who you bought from',
    body: 'Pick the vendor for this stock. Import stays off until one is chosen.',
  },
  {
    target: guideTarget(IMPORT_MARKS.submit),
    title: 'Import',
    body: 'Saves every row as new stock in one go, as a purchase from that vendor. Importing the same file twice adds it twice.',
  },
];
