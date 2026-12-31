/** Cafe Menu tour (spec guided-tour, wave 5). Points at the editors and Save menu, never uses them. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const CAFE_MENU_GUIDE_ID = 'cafe-menu';

export const CAFE_MENU_MARKS = {
  stats: 'cafe-menu.stats',
  search: 'cafe-menu.search',
  sections: 'cafe-menu.sections',
  section: 'cafe-menu.section',
  item: 'cafe-menu.item',
  available: 'cafe-menu.available',
  add: 'cafe-menu.add',
  save: 'cafe-menu.save',
} as const;

export function cafeMenuGuideSteps(page: { openFirstSection: () => void }): PageGuideStep[] {
  return [
    {
      target: guideTarget(CAFE_MENU_MARKS.stats),
      title: 'At a glance',
      body: 'How many sections and items your menu has, and how many are on sale now.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.search),
      title: 'Find an item',
      body: 'Search your menu items or sections. It only filters this page.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.sections),
      title: 'Your menu',
      body: 'Sections like Main course or Drinks, each with its items. The prices here are the prices on Counter and Dine In.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.section),
      title: 'A section',
      body: 'Name the section here. The arrow folds it away, and Delete removes it once you save.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.item),
      title: 'A dish',
      body: 'Its name and price. Add portions like Half and Full to price it by size, and pick the station that gets its kitchen ticket.',
      prepare: page.openFirstSection,
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.available),
      title: 'Available or hidden',
      body: 'Mark an item unavailable to hide it from Counter and Dine In for now, without deleting it.',
      prepare: page.openFirstSection,
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.add),
      title: 'Add items',
      body: 'Add a dish to this section, or a ready-made stock item, like a bottled drink, with Add stock item.',
      prepare: page.openFirstSection,
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.save),
      title: 'Save your changes',
      body: 'Nothing is kept until you press Save menu. Unsaved changes shows when there is something to save.',
    },
  ];
}
