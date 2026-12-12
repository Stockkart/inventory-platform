// Feature: guided-tour: the Dashboard tour points at parts the Dashboard and its frame mark.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHELL_GUIDE_MARKS } from '@inventory-platform/routing';
import { OVERVIEW_GUIDE_ID, OVERVIEW_GUIDE_STEPS, OVERVIEW_MARKS } from './overviewGuide';

const src = (name: string) => readFileSync(resolve(__dirname, name), 'utf8');

describe('Dashboard tour', () => {
  const overview = src('OverviewPage.tsx');
  const layout = src('DashboardLayout.tsx');

  it('registers itself with an id the API accepts', () => {
    expect(OVERVIEW_GUIDE_ID).toMatch(/^[a-z0-9][a-z0-9.-]{0,63}$/);
    expect(overview).toContain('usePageGuide(');
    expect(overview).toContain('id: OVERVIEW_GUIDE_ID');
  });

  it('every Dashboard mark is on the page once', () => {
    for (const key of Object.keys(OVERVIEW_MARKS)) {
      expect(overview.split(`data-guide={OVERVIEW_MARKS.${key}}`).length - 1, key).toBe(1);
    }
  });

  it('every frame mark is on the dashboard layout once', () => {
    for (const key of Object.keys(SHELL_GUIDE_MARKS)) {
      expect(layout.split(`data-guide={SHELL_GUIDE_MARKS.${key}}`).length - 1, key).toBe(1);
    }
  });

  it('points at the Get started card, every Dashboard mark and every frame mark, each once', () => {
    const targets = OVERVIEW_GUIDE_STEPS.map((s) => s.target);
    const expected = [
      'get-started',
      ...Object.values(OVERVIEW_MARKS),
      ...Object.values(SHELL_GUIDE_MARKS),
    ].map((m) => `[data-guide="${m}"]`);
    expect(new Set(targets)).toEqual(new Set(expected));
    expect(targets).toHaveLength(expected.length);
  });

  it('has short wording', () => {
    for (const step of OVERVIEW_GUIDE_STEPS) {
      expect(step.title.length).toBeLessThanOrEqual(30);
      expect(step.body.length).toBeLessThanOrEqual(160);
    }
  });
});
