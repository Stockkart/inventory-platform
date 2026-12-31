// Feature: guided-tour (wave 5): every cafe page tour points at parts its page marks.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PageGuideStep } from '@inventory-platform/routing';
import * as g from './pageGuides';

const src = (path: string) => readFileSync(resolve(__dirname, path), 'utf8');

/** The API's rule for an id saved on the account (GuideSeenService.GUIDE_ID). */
const GUIDE_ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

interface Tour {
  name: string;
  id: string;
  idName: string;
  marks: Record<string, string>;
  marksName: string;
  steps: PageGuideStep[];
  /** The page first, plus any part in its own file that carries marks. */
  files: string[];
}

const noop = () => undefined;

const TOURS: Tour[] = [
  {
    name: 'Menu',
    id: g.CAFE_MENU_GUIDE_ID,
    idName: 'CAFE_MENU_GUIDE_ID',
    marks: g.CAFE_MENU_MARKS,
    marksName: 'CAFE_MENU_MARKS',
    steps: g.cafeMenuGuideSteps({ openFirstSection: noop }),
    files: ['../pages/MenuAdminPage.tsx', '../ui/MenuDishRow.tsx'],
  },
  {
    name: 'Ingredient Search',
    id: g.CAFE_INGREDIENTS_GUIDE_ID,
    idName: 'CAFE_INGREDIENTS_GUIDE_ID',
    marks: g.CAFE_INGREDIENTS_MARKS,
    marksName: 'CAFE_INGREDIENTS_MARKS',
    steps: g.CAFE_INGREDIENTS_GUIDE_STEPS,
    files: ['../pages/ManualStockPage.tsx'],
  },
];

describe.each(TOURS)('$name tour', ({ id, idName, marks, marksName, steps, files }) => {
  const sources = files.map(src);
  const all = sources.join('\n');

  it('has an id the API accepts, and registers itself on the page', () => {
    expect(id).toMatch(GUIDE_ID);
    expect(sources[0]).toContain('usePageGuide(');
    expect(sources[0]).toContain(`id: ${idName}`);
  });

  it('every mark is put on the page exactly once', () => {
    for (const key of Object.keys(marks)) {
      // `data-guide={X.key}`, or on the first one of a list only (`i === 0 ? X.key : undefined`),
      // also when handed to a card that puts it on its buttons (`guideMark={…}`).
      const use = new RegExp(
        `(?:data-guide|guideMark)=\\{[^{}]*\\b${marksName}\\.${key}\\b[^{}]*\\}`,
        'g',
      );
      expect(all.match(use)?.length ?? 0, `${marksName}.${key}`).toBe(1);
    }
  });

  it('every step points at one of its marks, no two at the same part, and every mark is used', () => {
    const own = Object.values(marks).map((m) => `[data-guide="${m}"]`);
    const targets = steps.map((s) => s.target);
    for (const target of targets) expect(own, target).toContain(target);
    expect(new Set(targets).size).toBe(targets.length);
    for (const mark of own) expect(targets, mark).toContain(mark);
  });

  it('has at most 10 steps, each with a short title and one or two short sentences', () => {
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.length).toBeLessThanOrEqual(10);
    for (const step of steps) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.title.length).toBeLessThanOrEqual(30);
      expect(step.body.length, step.title).toBeLessThanOrEqual(160);
      expect(
        step.body.split(/[.!?](\s|$)/).filter((p) => p.trim().length > 1).length,
        step.title,
      ).toBeLessThanOrEqual(3);
    }
  });

  it('every mark name belongs to this tour', () => {
    for (const mark of Object.values(marks)) expect(mark.startsWith(`${id}.`), mark).toBe(true);
  });
});

describe('Menu tour', () => {
  it('unfolds the first section before each step on a dish', () => {
    let opens = 0;
    const steps = g.cafeMenuGuideSteps({ openFirstSection: () => opens++ });
    for (const step of steps) step.prepare?.();
    expect(opens).toBe(3);
  });

  it('never starts by itself over unsaved changes or the stock picker', () => {
    expect(src('../pages/MenuAdminPage.tsx')).toContain(
      'canAutoStart: () => !isDirty && pickerSectionId === null',
    );
  });
});

describe('Ingredient Search tour', () => {
  it('the card puts the mark it is given on its buttons', () => {
    expect(src('../pages/IngredientSearchCard.tsx')).toContain('data-guide={guideMark}');
  });
});
