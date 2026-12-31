/** Profile tour: one step per tab, each opened in turn (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const PROFILE_GUIDE_ID = 'profile';

export const PROFILE_MARKS = {
  tabs: 'profile.tabs',
  details: 'profile.details',
  numbering: 'profile.numbering',
  invoice: 'profile.invoice',
  panel: 'profile.panel',
} as const;

/**
 * The panel of a registered tab (labels, cards, …): one mark for all of them, told apart by the
 * tab id the page puts next to it, so each tab's step points at its own panel.
 */
export function profilePanelTarget(tabId: string): string {
  return `${guideTarget(PROFILE_MARKS.panel)}[data-profile-tab="${tabId}"]`;
}

export function profileGuideSteps(page: {
  showTab: (tab: string) => void;
  hrShop?: boolean;
}): PageGuideStep[] {
  const steps: PageGuideStep[] = [
    {
      target: guideTarget(PROFILE_MARKS.tabs),
      title: 'Shop settings',
      body: page.hrShop
        ? 'Each tab sets up one part: your shop’s details, HR and how StockKart looks.'
        : 'Each tab sets up one part of your shop: its details, bill numbers, bill layout, labels and more.',
      prepare: () => page.showTab('shop'),
    },
    {
      target: guideTarget(PROFILE_MARKS.details),
      title: 'Shop details',
      body: 'Your shop’s name, contact and tax numbers. Edit profile changes the tagline and address.',
      prepare: () => page.showTab('shop'),
    },
    {
      target: guideTarget(PROFILE_MARKS.numbering),
      title: 'Bill numbers',
      body: 'Choose how invoice numbers look and where they start, for example to carry on from your old software.',
      prepare: () => page.showTab('numbering'),
    },
    {
      target: guideTarget(PROFILE_MARKS.invoice),
      title: 'Bill layout',
      body: 'Pick the paper and what each bill shows, add your logo and signature, and see a live preview.',
      prepare: () => page.showTab('invoice'),
    },
    {
      target: profilePanelTarget('labels'),
      title: 'Barcode labels',
      body: 'Set the sticker size and what each label prints, then print a test sticker.',
      prepare: () => page.showTab('labels'),
    },
    {
      target: profilePanelTarget('cards'),
      title: 'Product cards',
      body: 'Choose which details show on product cards when you search and sell.',
      prepare: () => page.showTab('cards'),
    },
    {
      target: profilePanelTarget('entry-columns'),
      title: 'Product Entry columns',
      body: 'Choose the columns everyone sees when entering stock. Required ones always stay.',
      prepare: () => page.showTab('entry-columns'),
    },
    {
      target: profilePanelTarget('rate-rules'),
      title: 'Rate rules',
      body: 'Rules that work out your selling rates from a base price, so you do not price each item by hand.',
      prepare: () => page.showTab('rate-rules'),
    },
    {
      target: profilePanelTarget('hr'),
      title: 'HR settings',
      body: 'Attendance, leave, payroll and staff roles, if you run HR in StockKart.',
      prepare: () => page.showTab('hr'),
    },
    {
      target: profilePanelTarget('appearance'),
      title: 'Appearance',
      body: 'Light or dark mode and your colour. The choice is kept in this browser.',
      prepare: () => page.showTab('appearance'),
    },
  ];
  if (!page.hrShop) return steps;
  // The other tabs are not on the page of an HR-only shop.
  const listed = [PROFILE_MARKS.tabs, PROFILE_MARKS.details].map(guideTarget);
  listed.push(profilePanelTarget('hr'), profilePanelTarget('appearance'));
  return steps.filter((step) => listed.includes(step.target));
}
