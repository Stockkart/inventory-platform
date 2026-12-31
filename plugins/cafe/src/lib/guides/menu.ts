/** Cafe Menu tour (spec guided-tour, wave 5; cafe menu-tables M1). Points at the list and the dish panel, never uses them. */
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
      body: 'How many sections and dishes your menu has, how many are sold out, and whether prices include GST.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.search),
      title: 'Find an item',
      body: 'Search your dishes or sections. The section chips under it jump to a section.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.sections),
      title: 'Your menu',
      body: 'Sections like Main course or Drinks, one row per dish. The prices here are the prices on Counter and Dine In.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.section),
      title: 'A section',
      body: 'Tap the name to fold the section. ⋯ renames it, sets one kitchen station for all its dishes, adds a stock item, or deletes it.',
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.item),
      title: 'A dish',
      body: 'Its veg mark, name and prices. Tap the row to change anything about it.',
      prepare: page.openFirstSection,
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.available),
      title: 'On sale or sold out',
      body: 'Switch a dish off when it runs out. It is hidden from Counter, Dine In and guests at once, without deleting it.',
      prepare: page.openFirstSection,
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.add),
      title: 'Add dishes',
      body: 'Add a dish to this section. A ready-made stock item, like a bottled drink, is in the section ⋯ menu.',
      prepare: page.openFirstSection,
    },
    {
      target: guideTarget(CAFE_MENU_MARKS.save),
      title: 'Change a dish',
      body: 'Tap a dish to open it beside the list: name, prices and portions, veg mark, photo, station. Save dish keeps it.',
    },
  ];
}
