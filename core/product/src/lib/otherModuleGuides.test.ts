// Feature: guided-tour (wave 3): tours of modules that have no test runner of their own
// (accounting, mis, analytics, taxation, reminders). Their tour files only import the routing
// helpers, so they are loaded here by path and checked like the product tours; their pages are
// read as text to check the marks.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PageGuideStep } from '@inventory-platform/routing';

const core = (path: string) => resolve(__dirname, '../../..', path);
const read = (path: string) => readFileSync(core(path), 'utf8');

/** A computed path, so neither the type check nor the module-boundary lint follows it. */
async function load(path: string): Promise<Record<string, unknown>> {
  return import(/* @vite-ignore */ core(path));
}

const accounting = await load('accounting/src/lib/pageGuides.ts');
const mis = await load('mis/src/lib/pageGuides.ts');
const analytics = await load('analytics/src/lib/analyticsGuide.ts');
const taxes = await load('taxation/src/lib/taxesGuide.ts');
const priceEdit = await load('pricing/src/lib/priceEditGuide.ts');
const reminders = await load('reminders/src/lib/pageGuides.ts');

/** The API's rule for an id saved on the account (GuideSeenService.GUIDE_ID). */
const GUIDE_ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

type StepsFn = (arg: unknown) => PageGuideStep[];

interface Tour {
  name: string;
  id: string;
  idName: string;
  marks: Record<string, string>;
  marksName: string;
  steps: PageGuideStep[];
  /** The page that declares the tour, then any of its parts that carry marks. */
  pages: string[];
  /**
   * A shared form the page hands its marks to (`guideMarks={X_MARKS}`); it puts each one on its
   * part as `data-guide={guideMarks?.key}`.
   */
  editor?: string;
}

function tour(
  name: string,
  mod: Record<string, unknown>,
  idName: string,
  marksName: string,
  steps: PageGuideStep[] | { fn: string; arg: unknown },
  pages: string[],
  editor?: string,
): Tour {
  return {
    name,
    id: mod[idName] as string,
    idName,
    marks: mod[marksName] as Record<string, string>,
    marksName,
    steps: Array.isArray(steps) ? steps : (mod[steps.fn] as StepsFn)(steps.arg),
    pages,
    editor,
  };
}

const showTab = { showTab: () => undefined };
const acc = (file: string) => `accounting/src/pages/${file}`;

const TOURS: Tour[] = [
  tour(
    'Accounting overview',
    accounting,
    'ACCOUNTING_GUIDE_ID',
    'ACCOUNTING_MARKS',
    accounting.ACCOUNTING_GUIDE_STEPS as PageGuideStep[],
    [acc('AccountingOverviewPage.tsx')],
  ),
  tour(
    'Journal',
    accounting,
    'ACCOUNTING_JOURNAL_GUIDE_ID',
    'ACCOUNTING_JOURNAL_MARKS',
    accounting.ACCOUNTING_JOURNAL_GUIDE_STEPS as PageGuideStep[],
    [acc('JournalEntriesPage.tsx')],
  ),
  tour(
    'Ledger',
    accounting,
    'ACCOUNTING_LEDGER_GUIDE_ID',
    'ACCOUNTING_LEDGER_MARKS',
    accounting.ACCOUNTING_LEDGER_GUIDE_STEPS as PageGuideStep[],
    [acc('LedgerPage.tsx')],
  ),
  ...(['VENDOR', 'CUSTOMER'] as const).map((partyType) =>
    tour(
      `Accounting ${partyType === 'VENDOR' ? 'Vendors' : 'Customers'}`,
      accounting,
      'ACCOUNTING_PARTIES_GUIDE_ID',
      'ACCOUNTING_PARTIES_MARKS',
      { fn: 'accountingPartiesGuideSteps', arg: partyType },
      [acc('PartiesPage.tsx')],
    ),
  ),
  tour(
    'Trial Balance',
    accounting,
    'ACCOUNTING_TRIAL_BALANCE_GUIDE_ID',
    'ACCOUNTING_TRIAL_BALANCE_MARKS',
    accounting.ACCOUNTING_TRIAL_BALANCE_GUIDE_STEPS as PageGuideStep[],
    [acc('TrialBalancePage.tsx')],
  ),
  tour(
    'Chart of Accounts',
    accounting,
    'ACCOUNTING_CHART_GUIDE_ID',
    'ACCOUNTING_CHART_MARKS',
    accounting.ACCOUNTING_CHART_GUIDE_STEPS as PageGuideStep[],
    [acc('ChartOfAccountsPage.tsx')],
  ),
  tour(
    'Profit & Loss',
    accounting,
    'ACCOUNTING_PNL_GUIDE_ID',
    'ACCOUNTING_PNL_MARKS',
    accounting.ACCOUNTING_PNL_GUIDE_STEPS as PageGuideStep[],
    [acc('ProfitAndLossPage.tsx')],
  ),
  tour(
    'Balance Sheet',
    accounting,
    'ACCOUNTING_BALANCE_SHEET_GUIDE_ID',
    'ACCOUNTING_BALANCE_SHEET_MARKS',
    accounting.ACCOUNTING_BALANCE_SHEET_GUIDE_STEPS as PageGuideStep[],
    [acc('BalanceSheetPage.tsx')],
  ),
  tour(
    'Opening balances',
    accounting,
    'ACCOUNTING_OPENING_GUIDE_ID',
    'ACCOUNTING_OPENING_MARKS',
    accounting.ACCOUNTING_OPENING_GUIDE_STEPS as PageGuideStep[],
    [acc('OpeningBalanceWizardPage.tsx')],
    'accounting/src/ui/JournalEntryEditor.tsx',
  ),
  tour(
    'Manual journal entry',
    accounting,
    'ACCOUNTING_JOURNAL_NEW_GUIDE_ID',
    'ACCOUNTING_JOURNAL_NEW_MARKS',
    accounting.ACCOUNTING_JOURNAL_NEW_GUIDE_STEPS as PageGuideStep[],
    [acc('ManualJournalEntryPage.tsx')],
    'accounting/src/ui/JournalEntryEditor.tsx',
  ),
  tour(
    'Journal entry',
    accounting,
    'ACCOUNTING_JOURNAL_ENTRY_GUIDE_ID',
    'ACCOUNTING_JOURNAL_ENTRY_MARKS',
    accounting.ACCOUNTING_JOURNAL_ENTRY_GUIDE_STEPS as PageGuideStep[],
    [acc('JournalEntryDetailPage.tsx')],
  ),
  ...(['VENDOR', 'CUSTOMER'] as const).map((partyType) =>
    tour(
      `${partyType === 'VENDOR' ? 'Vendor' : 'Customer'} statement`,
      accounting,
      'ACCOUNTING_STATEMENT_GUIDE_ID',
      'ACCOUNTING_STATEMENT_MARKS',
      { fn: 'accountingStatementGuideSteps', arg: partyType },
      [acc('PartyStatementPage.tsx')],
    ),
  ),
  tour(
    'Price edit',
    priceEdit,
    'PRICE_EDIT_GUIDE_ID',
    'PRICE_EDIT_MARKS',
    priceEdit.PRICE_EDIT_GUIDE_STEPS as PageGuideStep[],
    ['pricing/src/pages/PriceEditPage.tsx'],
  ),
  tour(
    'Vendor Money',
    mis,
    'MIS_VENDOR_MONEY_GUIDE_ID',
    'MIS_VENDOR_MONEY_MARKS',
    mis.MIS_VENDOR_MONEY_GUIDE_STEPS as PageGuideStep[],
    ['mis/src/pages/VendorMoneyMisPage.tsx'],
  ),
  tour(
    'Customer MIS',
    mis,
    'MIS_CUSTOMER_MONEY_GUIDE_ID',
    'MIS_CUSTOMER_MONEY_MARKS',
    { fn: 'misCustomerMoneyGuideSteps', arg: showTab },
    ['mis/src/pages/CustomerMoneyMisPage.tsx'],
  ),
  tour(
    'Stock MIS',
    mis,
    'MIS_STOCK_GUIDE_ID',
    'MIS_STOCK_MARKS',
    mis.MIS_STOCK_GUIDE_STEPS as PageGuideStep[],
    ['mis/src/pages/StockMisPage.tsx'],
  ),
  tour(
    'Analytics',
    analytics,
    'ANALYTICS_GUIDE_ID',
    'ANALYTICS_MARKS',
    { fn: 'analyticsGuideSteps', arg: showTab },
    ['analytics/src/pages/AnalyticsPage.tsx', 'analytics/src/ui/SalesAnalytics.tsx'],
  ),
  tour('Taxes', taxes, 'TAXES_GUIDE_ID', 'TAXES_MARKS', { fn: 'taxesGuideSteps', arg: showTab }, [
    'taxation/src/pages/TaxesPage.tsx',
    'taxation/src/pages/Gstr1Tab.tsx',
    'taxation/src/pages/Gstr2Tab.tsx',
    'taxation/src/pages/Gstr3bTab.tsx',
  ]),
  tour(
    'Reminders',
    reminders,
    'REMINDERS_GUIDE_ID',
    'REMINDERS_MARKS',
    reminders.REMINDERS_GUIDE_STEPS as PageGuideStep[],
    ['reminders/src/pages/RemindersPage.tsx'],
  ),
  tour(
    'Inventory Alert',
    reminders,
    'INVENTORY_ALERT_GUIDE_ID',
    'INVENTORY_ALERT_MARKS',
    reminders.INVENTORY_ALERT_GUIDE_STEPS as PageGuideStep[],
    ['reminders/src/pages/InventoryAlertPage.tsx'],
  ),
];

describe.each(TOURS)('$name tour', ({ id, idName, marks, marksName, steps, pages, editor }) => {
  const host = read(pages[0]);
  const sources = pages.map(read).join('\n');

  it('has an id the API accepts, and its page registers it', () => {
    expect(id).toMatch(GUIDE_ID);
    expect(host).toContain('usePageGuide(');
    expect(host).toContain(`id: ${idName}`);
  });

  it('every mark is put on the page exactly once', () => {
    expect(Object.keys(marks).length).toBeGreaterThan(0);
    for (const key of Object.keys(marks)) {
      // `data-guide={X.key}`, only on the first row (`index === 0 ? X.key : …`), or handed to a
      // section that puts it on itself (`guide={X.key}`).
      const use = new RegExp(
        `(?:data-guide|guide)=\\{[^{}]*\\b${marksName}\\.${key}\\b[^{}]*\\}`,
        'g',
      );
      const direct = sources.match(use)?.length ?? 0;
      if (direct === 0 && editor) {
        expect(host, `${marksName} handed to the form`).toContain(`guideMarks={${marksName}}`);
        expect(read(editor), `${marksName}.${key} in the form`).toContain(
          `data-guide={guideMarks?.${key}}`,
        );
      } else {
        expect(direct, `${marksName}.${key}`).toBe(1);
      }
    }
  });

  it('every step points at one of its marks, each part once, and every mark has a step', () => {
    const own = Object.values(marks).map((m) => `[data-guide="${m}"]`);
    // A tab's panel: one mark, told apart by the tab id next to it.
    const isOwn = (target: string) =>
      own.some((sel) => target === sel || target.startsWith(`${sel}[`));
    const targets = steps.map((s) => s.target);
    for (const target of targets) expect(isOwn(target), target).toBe(true);
    expect(new Set(targets).size).toBe(targets.length);
    for (const sel of own) {
      expect(
        targets.some((t) => t === sel || t.startsWith(`${sel}[`)),
        sel,
      ).toBe(true);
    }
  });

  it('every step has a short title and one or two short sentences', () => {
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.length).toBeLessThanOrEqual(10);
    for (const step of steps) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.title.length).toBeLessThanOrEqual(30);
      expect(step.body.length).toBeGreaterThan(0);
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

describe('tabbed tours open each tab before showing it', () => {
  const opened = (fn: unknown) => {
    const shown: string[] = [];
    for (const step of (fn as StepsFn)({ showTab: (tab: string) => shown.push(tab) })) {
      step.prepare?.();
    }
    return [...new Set(shown)];
  };

  it('Analytics: all six tabs, sales first', () => {
    expect(opened(analytics.analyticsGuideSteps)).toEqual([
      'sales',
      'profit',
      'inventory',
      'vendors',
      'customers',
      'products',
    ]);
  });

  it('Taxes: GSTR-1, then GSTR-2, then GSTR-3B', () => {
    expect(opened(taxes.taxesGuideSteps)).toEqual(['gstr1', 'gstr2', 'gstr3b']);
  });

  it('Customer MIS: money, then sales', () => {
    expect(opened(mis.misCustomerMoneyGuideSteps)).toEqual(['money', 'sales']);
  });

  it('every analytics tab has a panel on the page', () => {
    const tabs = read('analytics/src/ui/AnalyticsTabs.tsx');
    for (const tab of opened(analytics.analyticsGuideSteps)) expect(tabs).toContain(`id: '${tab}'`);
    expect(read('analytics/src/pages/AnalyticsPage.tsx')).toContain(
      'data-analytics-tab={activeTab}',
    );
  });
});

describe('Accounting Vendors and Customers share one tour', () => {
  it('words it for the page it is on', () => {
    const fn = accounting.accountingPartiesGuideSteps as StepsFn;
    const vendor = fn('VENDOR').map((s) => s.title);
    const customer = fn('CUSTOMER').map((s) => s.title);
    expect(vendor).toContain('Total you owe');
    expect(customer).toContain('Total owed to you');
  });
});
