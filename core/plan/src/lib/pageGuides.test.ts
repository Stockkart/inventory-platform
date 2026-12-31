// Feature: guided-tour (wave 2): every plan-module page tour points at parts its page marks.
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
  /** The page, plus any part of it in its own file that carries marks. */
  files: string[];
}

function checkTours(tours: Tour[]) {
  describe.each(tours)('$name tour', ({ id, idName, marks, marksName, steps, files }) => {
    const sources = files.map(src);
    const all = sources.join('\n');

    it('has an id the API accepts, and registers itself on the page', () => {
      expect(id).toMatch(GUIDE_ID);
      expect(sources[0]).toContain('usePageGuide(');
      expect(sources[0]).toContain(`id: ${idName}`);
    });

    it('every mark is put on the page exactly once', () => {
      for (const key of Object.keys(marks)) {
        expect(
          all.split(`data-guide={${marksName}.${key}}`).length - 1,
          `${marksName}.${key}`,
        ).toBe(1);
      }
    });

    it('every step points at one of its marks, no two at the same part, and every mark is used', () => {
      const own = Object.values(marks).map((m) => `[data-guide="${m}"]`);
      const targets = steps.map((s) => s.target);
      for (const target of targets) {
        expect(
          own.some((m) => target.startsWith(m)),
          target,
        ).toBe(true);
      }
      expect(new Set(targets).size).toBe(targets.length);
      for (const mark of own)
        expect(
          targets.some((t) => t.startsWith(mark)),
          mark,
        ).toBe(true);
    });

    it('has at most 10 steps, each with a short title and one or two short sentences', () => {
      expect(steps.length).toBeGreaterThan(0);
      expect(steps.length).toBeLessThanOrEqual(10);
      for (const step of steps) {
        expect(step.title.length).toBeLessThanOrEqual(30);
        expect(step.body.length).toBeLessThanOrEqual(160);
        expect(
          step.body.split(/[.!?](\s|$)/).filter((p) => p.trim().length > 1).length,
        ).toBeLessThanOrEqual(3);
      }
    });

    it('every mark name belongs to this tour', () => {
      for (const mark of Object.values(marks)) expect(mark.startsWith(`${id}.`), mark).toBe(true);
    });
  });
}

checkTours([
  {
    name: 'My Plan',
    id: g.PLAN_STATUS_GUIDE_ID,
    idName: 'PLAN_STATUS_GUIDE_ID',
    marks: g.PLAN_STATUS_MARKS,
    marksName: 'PLAN_STATUS_MARKS',
    steps: g.planStatusGuideSteps(false),
    files: ['../pages/PlanStatusPage.tsx'],
  },
  {
    name: 'My Plan (HR shop)',
    id: g.PLAN_STATUS_GUIDE_ID,
    idName: 'PLAN_STATUS_GUIDE_ID',
    marks: g.PLAN_STATUS_MARKS,
    marksName: 'PLAN_STATUS_MARKS',
    steps: g.planStatusGuideSteps(true),
    files: ['../pages/PlanStatusPage.tsx'],
  },
  {
    name: 'Payment',
    id: g.PLAN_PAYMENT_GUIDE_ID,
    idName: 'PLAN_PAYMENT_GUIDE_ID',
    marks: g.PLAN_PAYMENT_MARKS,
    marksName: 'PLAN_PAYMENT_MARKS',
    steps: g.PLAN_PAYMENT_GUIDE_STEPS,
    files: ['../pages/PlanPaymentPage.tsx'],
  },
  {
    name: 'Referrals & Wallet',
    id: g.REFERRALS_GUIDE_ID,
    idName: 'REFERRALS_GUIDE_ID',
    marks: g.REFERRALS_MARKS,
    marksName: 'REFERRALS_MARKS',
    steps: g.REFERRALS_GUIDE_STEPS,
    files: ['../pages/ReferralsPage.tsx'],
  },
]);
