// Feature: guided-tour (wave 2): every user-module page tour points at parts its page marks.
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

const shown: string[] = [];
const profileSteps = g.profileGuideSteps({ showTab: (tab) => shown.push(tab) });

checkTours([
  {
    name: 'Customers',
    id: g.CUSTOMERS_GUIDE_ID,
    idName: 'CUSTOMERS_GUIDE_ID',
    marks: g.CUSTOMERS_MARKS,
    marksName: 'CUSTOMERS_MARKS',
    steps: g.CUSTOMERS_GUIDE_STEPS,
    files: ['../pages/CustomersPage.tsx'],
  },
  {
    name: 'Vendors',
    id: g.VENDORS_GUIDE_ID,
    idName: 'VENDORS_GUIDE_ID',
    marks: g.VENDORS_MARKS,
    marksName: 'VENDORS_MARKS',
    steps: g.VENDORS_GUIDE_STEPS,
    files: ['../pages/VendorsPage.tsx'],
  },
  {
    name: 'Shops',
    id: g.SHOPS_GUIDE_ID,
    idName: 'SHOPS_GUIDE_ID',
    marks: g.SHOPS_MARKS,
    marksName: 'SHOPS_MARKS',
    steps: g.SHOPS_GUIDE_STEPS,
    files: ['../pages/ShopsPage.tsx'],
  },
  {
    name: 'Profile',
    id: g.PROFILE_GUIDE_ID,
    idName: 'PROFILE_GUIDE_ID',
    marks: g.PROFILE_MARKS,
    marksName: 'PROFILE_MARKS',
    steps: profileSteps,
    files: ['../pages/ProfilePage.tsx'],
  },
  {
    name: 'Shop Users',
    id: g.SHOP_USERS_GUIDE_ID,
    idName: 'SHOP_USERS_GUIDE_ID',
    marks: g.SHOP_USERS_MARKS,
    marksName: 'SHOP_USERS_MARKS',
    steps: g.SHOP_USERS_GUIDE_STEPS,
    files: ['../pages/ShopUsersPage.tsx', '../ui/ShopUsersList.tsx'],
  },
  {
    name: 'Invitations',
    id: g.INVITATIONS_GUIDE_ID,
    idName: 'INVITATIONS_GUIDE_ID',
    marks: g.INVITATIONS_MARKS,
    marksName: 'INVITATIONS_MARKS',
    steps: g.INVITATIONS_GUIDE_STEPS,
    files: ['../pages/InvitationsPage.tsx'],
  },
  {
    name: 'My Invitations',
    id: g.MY_INVITATIONS_GUIDE_ID,
    idName: 'MY_INVITATIONS_GUIDE_ID',
    marks: g.MY_INVITATIONS_MARKS,
    marksName: 'MY_INVITATIONS_MARKS',
    steps: g.MY_INVITATIONS_GUIDE_STEPS,
    files: ['../pages/MyInvitationsPage.tsx'],
  },
  {
    name: 'Join Requests',
    id: g.JOIN_REQUESTS_GUIDE_ID,
    idName: 'JOIN_REQUESTS_GUIDE_ID',
    marks: g.JOIN_REQUESTS_MARKS,
    marksName: 'JOIN_REQUESTS_MARKS',
    steps: g.JOIN_REQUESTS_GUIDE_STEPS,
    files: ['../pages/JoinRequestsPage.tsx'],
  },
  {
    name: 'Access control',
    id: g.ACCESS_CONTROL_GUIDE_ID,
    idName: 'ACCESS_CONTROL_GUIDE_ID',
    marks: g.ACCESS_CONTROL_MARKS,
    marksName: 'ACCESS_CONTROL_MARKS',
    steps: g.ACCESS_CONTROL_GUIDE_STEPS,
    files: ['../pages/AccessControlPage.tsx'],
  },
  {
    name: 'WhatsApp Marketing',
    id: g.WHATSAPP_GUIDE_ID,
    idName: 'WHATSAPP_GUIDE_ID',
    marks: g.WHATSAPP_MARKS,
    marksName: 'WHATSAPP_MARKS',
    steps: g.WHATSAPP_GUIDE_STEPS,
    files: ['../pages/WhatsAppMarketingPage.tsx'],
  },
]);

describe('Profile tour', () => {
  it('opens each tab in order before its step', () => {
    shown.length = 0;
    for (const step of profileSteps) step.prepare?.();
    expect(shown).toEqual([
      'shop',
      'shop',
      'numbering',
      'invoice',
      'labels',
      'cards',
      'entry-columns',
      'rate-rules',
      'hr',
      'appearance',
    ]);
  });

  it('points each registered tab at its own panel', () => {
    expect(g.profilePanelTarget('labels')).toBe(
      '[data-guide="profile.panel"][data-profile-tab="labels"]',
    );
    // the ids are the ones plugins/registry registers
    const registry = src('../../../../plugins/registry/src/profile-tabs.ts');
    for (const id of ['labels', 'cards', 'entry-columns', 'rate-rules', 'hr', 'appearance']) {
      expect(registry).toMatch(new RegExp(`_PROFILE_TAB_ID = '${id}';`));
    }
  });

  it('the panel carries the active tab id next to the mark', () => {
    expect(src('../pages/ProfilePage.tsx')).toContain('data-profile-tab={activeExtension.id}');
  });
});

describe('WhatsApp Marketing tour', () => {
  it('says plainly that sending is not switched on yet', () => {
    // the page only shows a preview (handleSendPreview); the tour must not promise more
    expect(src('../pages/WhatsAppMarketingPage.tsx')).toContain('handleSendPreview');
    expect(g.WHATSAPP_GUIDE_STEPS.at(-1)?.body).toMatch(/not switched on yet/);
  });
});
