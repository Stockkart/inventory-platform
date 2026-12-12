/** Reminders tour (spec guided-tour, wave 3). Points at Create reminder, never opens it. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const REMINDERS_GUIDE_ID = 'reminders';

export const REMINDERS_MARKS = {
  create: 'reminders.create',
  expiry: 'reminders.expiry',
  filters: 'reminders.filters',
  list: 'reminders.list',
} as const;

export const REMINDERS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(REMINDERS_MARKS.create),
    title: 'Add a reminder',
    body: 'Set a date and time for anything you must not forget, like a payment or a reorder. Notes are optional.',
  },
  {
    target: guideTarget(REMINDERS_MARKS.expiry),
    title: 'Expiry at a glance',
    body: 'How many items have expired, expire within 7 or 30 days, and how many carry an expiry date at all.',
  },
  {
    target: guideTarget(REMINDERS_MARKS.filters),
    title: 'Filter the list',
    body: 'Show pending or completed reminders, and expiry or custom ones. Expiry reminders come from your stock’s dates.',
  },
  {
    target: guideTarget(REMINDERS_MARKS.list),
    title: 'Your reminders',
    body: 'High means overdue or due within 3 days. Edit changes a reminder or marks it done, and View details opens the product.',
  },
];
