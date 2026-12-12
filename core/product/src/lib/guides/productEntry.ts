/** Product Entry tour (spec guided-tour). Marks are `data-guide` names on ProductEntryPage. */
import { PAGE_KEYS_GUIDE, guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const PRODUCT_ENTRY_GUIDE_ID = 'product-entry';

export const PRODUCT_ENTRY_MARKS = {
  upload: 'product-entry.upload',
  vendor: 'product-entry.vendor',
  invoice: 'product-entry.invoice',
  products: 'product-entry.products',
  view: 'product-entry.view',
  payment: 'product-entry.payment',
  register: 'product-entry.register',
} as const;

export const PRODUCT_ENTRY_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.upload),
    title: 'Start from a photo',
    body: "Have the vendor's bill? Upload a photo and we fill in the products for you to check.",
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.vendor),
    title: 'Who sold it',
    body: 'Pick the vendor from your list, or create a new one. Every product below is bought from them.',
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.invoice),
    title: "The vendor's bill",
    body: 'Enter the bill number, date and totals to keep a record of each purchase. Leave it blank to just add stock.',
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.products),
    title: 'Add the products',
    body: 'Press Add Product for each item. Start typing a name to pick a product you already stock.',
  },
  // The next three parts exist only once the bill has a product; the tour leaves them out before.
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.view),
    title: 'Form or grid',
    body: 'Switch between one product at a time and a grid of all of them.',
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.payment),
    title: 'Paying the vendor',
    body: 'Choose how this bill was paid. Anything left unpaid is added to what you owe this vendor.',
  },
  {
    target: guideTarget(PRODUCT_ENTRY_MARKS.register),
    title: 'Save the stock',
    body: 'Register adds every product to your stock. Cancel clears this entry.',
  },
  {
    target: guideTarget(PAGE_KEYS_GUIDE),
    title: 'Keys for this page',
    body: 'Add a product and register the bill from the keyboard.',
  },
];
