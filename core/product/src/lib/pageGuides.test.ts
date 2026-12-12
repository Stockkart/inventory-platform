// Feature: guided-tour, R3: the tours of Scan & Sell and Product Entry point at parts the pages
// really mark. The pages are too large to render here; the browser run covers the rest.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PRODUCT_ENTRY_GUIDE_ID,
  PRODUCT_ENTRY_GUIDE_STEPS,
  PRODUCT_ENTRY_MARKS,
  SCAN_SELL_GUIDE_ID,
  SCAN_SELL_GUIDE_STEPS,
  SCAN_SELL_MARKS,
} from './pageGuides';

const page = (name: string) => readFileSync(resolve(__dirname, '../pages', name), 'utf8');

/** The API's rule for an id saved on the account (GuideSeenService.GUIDE_ID). */
const GUIDE_ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

const CASES = [
  {
    name: 'Scan & Sell',
    id: SCAN_SELL_GUIDE_ID,
    steps: SCAN_SELL_GUIDE_STEPS,
    marks: SCAN_SELL_MARKS,
    marksName: 'SCAN_SELL_MARKS',
    idName: 'SCAN_SELL_GUIDE_ID',
    source: page('ScanSellPage.tsx'),
  },
  {
    name: 'Product Entry',
    id: PRODUCT_ENTRY_GUIDE_ID,
    steps: PRODUCT_ENTRY_GUIDE_STEPS,
    marks: PRODUCT_ENTRY_MARKS,
    marksName: 'PRODUCT_ENTRY_MARKS',
    idName: 'PRODUCT_ENTRY_GUIDE_ID',
    source: page('ProductEntryPage.tsx'),
  },
];

describe.each(CASES)('$name tour', ({ id, steps, marks, marksName, idName, source }) => {
  it('has an id the API accepts', () => {
    expect(id).toMatch(GUIDE_ID);
  });

  it('registers itself on the page', () => {
    expect(source).toContain('usePageGuide(');
    expect(source).toContain(`id: ${idName}`);
  });

  it('every mark is put on the page exactly once', () => {
    for (const key of Object.keys(marks)) {
      const uses = source.split(`data-guide={${marksName}.${key}}`).length - 1;
      expect(uses, `${marksName}.${key}`).toBe(1);
    }
  });

  it('every step points at one of its marks or at the key strip, each once', () => {
    const known = new Set([...Object.values(marks), 'page-keys'].map((m) => `[data-guide="${m}"]`));
    const targets = steps.map((s) => s.target);
    for (const target of targets) expect(known.has(target), target).toBe(true);
    expect(new Set(targets).size).toBe(targets.length);
    // no mark without a step
    expect(targets).toHaveLength(known.size);
  });

  it('every step has a short title and one or two short sentences', () => {
    for (const step of steps) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.title.length).toBeLessThanOrEqual(30);
      expect(step.body.length).toBeGreaterThan(0);
      expect(step.body.length).toBeLessThanOrEqual(140);
    }
  });
});
