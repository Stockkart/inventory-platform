// Feature: guided-tour (wave 4): every HR page tour points at parts its page marks.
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
  /** The file that declares the tour first, plus any part in its own file that carries marks. */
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
        // `data-guide={X.key}`, on the first row only (`i === 0 ? X.key : undefined`), or only
        // with the tour on (`mark(X.key)`).
        const use = new RegExp(`data-guide=\\{[^{}]*\\b${marksName}\\.${key}\\b[^{}]*\\}`, 'g');
        expect(all.match(use)?.length ?? 0, `${marksName}.${key}`).toBe(1);
      }
    });

    it('every step points at one of its marks, no two at the same part, and every mark is used', () => {
      const own = Object.values(marks).map((m) => `[data-guide="${m}"]`);
      const targets = steps.map((s) => s.target);
      for (const target of targets) {
        expect(
          own.some((m) => target === m || target.startsWith(`${m} `) || target.startsWith(`${m}[`)),
          target,
        ).toBe(true);
      }
      expect(new Set(targets).size).toBe(targets.length);
      for (const mark of own) {
        expect(
          targets.some((t) => t === mark || t.startsWith(`${mark} `) || t.startsWith(`${mark}[`)),
          mark,
        ).toBe(true);
      }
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
}

/** Runs every step's `prepare` and returns the tabs it opened, in order, without repeats. */
function opened<T extends string>(build: (page: { showTab: (tab: T) => void }) => PageGuideStep[]) {
  const shown: T[] = [];
  for (const step of build({ showTab: (tab) => shown.push(tab) })) step.prepare?.();
  return shown.filter((tab, i) => shown[i - 1] !== tab);
}

const noop = () => undefined;

checkTours([
  {
    name: 'Employees',
    id: g.HR_EMPLOYEES_GUIDE_ID,
    idName: 'HR_EMPLOYEES_GUIDE_ID',
    marks: g.HR_EMPLOYEES_MARKS,
    marksName: 'HR_EMPLOYEES_MARKS',
    steps: g.hrEmployeesGuideSteps({ showList: noop }),
    files: ['../pages/EmployeesPage.tsx'],
  },
  {
    name: 'Attendance',
    id: g.HR_ATTENDANCE_GUIDE_ID,
    idName: 'HR_ATTENDANCE_GUIDE_ID',
    marks: g.HR_ATTENDANCE_MARKS,
    marksName: 'HR_ATTENDANCE_MARKS',
    steps: g.HR_ATTENDANCE_GUIDE_STEPS,
    files: ['../pages/AttendanceDailyPage.tsx'],
  },
  {
    name: 'Attendance requests',
    id: g.HR_ATTENDANCE_REQUESTS_GUIDE_ID,
    idName: 'HR_ATTENDANCE_REQUESTS_GUIDE_ID',
    marks: g.HR_ATTENDANCE_REQUESTS_MARKS,
    marksName: 'HR_ATTENDANCE_REQUESTS_MARKS',
    steps: g.HR_ATTENDANCE_REQUESTS_GUIDE_STEPS,
    files: ['../pages/AttendanceRequestsPage.tsx'],
  },
  {
    name: 'Leave',
    id: g.HR_LEAVE_GUIDE_ID,
    idName: 'HR_LEAVE_GUIDE_ID',
    marks: g.HR_LEAVE_MARKS,
    marksName: 'HR_LEAVE_MARKS',
    steps: g.hrLeaveGuideSteps({ showTab: noop }),
    files: ['../pages/LeavePage.tsx'],
  },
  {
    name: 'Notices',
    id: g.HR_NOTICES_GUIDE_ID,
    idName: 'HR_NOTICES_GUIDE_ID',
    marks: g.HR_NOTICES_MARKS,
    marksName: 'HR_NOTICES_MARKS',
    steps: g.HR_NOTICES_GUIDE_STEPS,
    files: ['../pages/NoticesPage.tsx'],
  },
  {
    name: 'Payroll',
    id: g.HR_PAYROLL_GUIDE_ID,
    idName: 'HR_PAYROLL_GUIDE_ID',
    marks: g.HR_PAYROLL_MARKS,
    marksName: 'HR_PAYROLL_MARKS',
    steps: g.HR_PAYROLL_GUIDE_STEPS,
    files: ['../pages/PayrollListPage.tsx'],
  },
  {
    name: 'Advances',
    id: g.HR_ADVANCES_GUIDE_ID,
    idName: 'HR_ADVANCES_GUIDE_ID',
    marks: g.HR_ADVANCES_MARKS,
    marksName: 'HR_ADVANCES_MARKS',
    steps: g.HR_ADVANCES_GUIDE_STEPS,
    files: ['../pages/AdvancesPage.tsx'],
  },
  {
    name: 'My HR',
    id: g.HR_ME_GUIDE_ID,
    idName: 'HR_ME_GUIDE_ID',
    marks: g.HR_ME_MARKS,
    marksName: 'HR_ME_MARKS',
    steps: g.HR_ME_GUIDE_STEPS,
    files: ['../pages/MyHrPage.tsx'],
  },
  {
    name: 'Attendance month register',
    id: g.HR_ATTENDANCE_MONTH_GUIDE_ID,
    idName: 'HR_ATTENDANCE_MONTH_GUIDE_ID',
    marks: g.HR_ATTENDANCE_MONTH_MARKS,
    marksName: 'HR_ATTENDANCE_MONTH_MARKS',
    steps: g.HR_ATTENDANCE_MONTH_GUIDE_STEPS,
    files: ['../pages/AttendanceMonthPage.tsx'],
  },
  {
    name: 'Employee',
    id: g.HR_EMPLOYEE_GUIDE_ID,
    idName: 'HR_EMPLOYEE_GUIDE_ID',
    marks: g.HR_EMPLOYEE_MARKS,
    marksName: 'HR_EMPLOYEE_MARKS',
    steps: g.hrEmployeeGuideSteps({ showTab: noop }),
    files: ['../pages/EmployeeDetailPage.tsx'],
  },
  {
    name: 'Payroll month',
    id: g.HR_PAYROLL_RUN_GUIDE_ID,
    idName: 'HR_PAYROLL_RUN_GUIDE_ID',
    marks: g.HR_PAYROLL_RUN_MARKS,
    marksName: 'HR_PAYROLL_RUN_MARKS',
    steps: g.HR_PAYROLL_RUN_GUIDE_STEPS,
    files: ['../pages/PayrollRunPage.tsx'],
  },
  {
    name: 'HR settings',
    id: g.HR_SETTINGS_GUIDE_ID,
    idName: 'HR_SETTINGS_GUIDE_ID',
    marks: g.HR_SETTINGS_MARKS,
    marksName: 'HR_SETTINGS_MARKS',
    steps: g.hrSettingsGuideSteps({ showTab: noop }),
    files: ['../ui/HrSettingsSection.tsx'],
  },
]);

describe('tabbed HR tours open each tab before showing it', () => {
  it('Leave: Requests, then Balances, then back to Requests for the last step', () => {
    expect(opened(g.hrLeaveGuideSteps)).toEqual(['requests', 'balances', 'requests']);
  });

  it('HR settings: Attendance, Leave, Payroll, then Roles', () => {
    expect(opened(g.hrSettingsGuideSteps)).toEqual(['attendance', 'leave', 'payroll', 'roles']);
  });

  it('HR settings tab ids are the section ids', () => {
    const section = src('../ui/HrSettingsSection.tsx');
    expect(section).toContain(
      "export const HR_SETTINGS_SECTIONS = ['attendance', 'leave', 'payroll', 'roles'] as const;",
    );
  });

  it('Employees: every list step opens the Employees tab first', () => {
    let opens = 0;
    for (const step of g.hrEmployeesGuideSteps({ showList: () => opens++ })) step.prepare?.();
    expect(opens).toBe(4);
  });
});

describe('Employee tour', () => {
  it('opens every tab the page can show, in order, and points at its panel', () => {
    expect(opened(g.hrEmployeeGuideSteps)).toEqual([
      'profile',
      'salary',
      'attendance',
      'leave',
      'advances',
      'payslips',
    ]);
    const page = src('../pages/EmployeeDetailPage.tsx');
    for (const tab of ['profile', 'salary', 'attendance', 'leave', 'advances', 'payslips']) {
      expect(page).toContain(`value: '${tab}'`);
    }
    expect(page).toContain('data-employee-tab={shownTab}');
  });
});

describe('HR settings tour', () => {
  it('runs only on HR → Settings, not inside the Profile → HR tab', () => {
    expect(src('../routes/settings.tsx')).toContain('<HrSettingsSection guide />');
    const profileTabs = src('../../../../plugins/registry/src/profile-tabs.ts');
    expect(profileTabs).toContain('createElement(HrSettingsSection)');
    expect(src('../ui/HrSettingsSection.tsx')).toContain('guide && enabled');
  });
});
