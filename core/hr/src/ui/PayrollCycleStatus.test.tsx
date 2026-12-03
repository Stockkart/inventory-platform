// Feature: payroll-cycle P4.1. Where the salary month stands on the payroll pages.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { HrSettingsResponse } from '@inventory-platform/hr/types';
import { PayrollCycleStatus } from './PayrollCycleStatus';

const SETTINGS = { payCycleStartDay: 26, lockReminderDays: 2, reviewDays: 3 } as HrSettingsResponse;

function show(today: string, finalised = false, toDate: string | null = null) {
  return render(
    <PayrollCycleStatus
      period="2026-12"
      toDate={toDate}
      finalised={finalised}
      settings={SETTINGS}
      today={today}
    />,
  );
}

describe('PayrollCycleStatus', () => {
  it('says when attendance closes while the month runs', () => {
    show('2026-12-20');
    expect(screen.getByRole('alert').textContent).toContain(
      'Attendance for December 2026 closes at the end of Fri, 25 Dec.',
    );
  });

  it('asks for a submit by the review date once closed, then warns when it passed', () => {
    show('2026-12-26');
    expect(screen.getByRole('alert').textContent).toContain('submit by Mon, 28 Dec.');
    show('2026-12-29');
    expect(screen.getAllByRole('alert')[1].textContent).toContain(
      'The review date for December 2026 (Mon, 28 Dec) has passed.',
    );
  });

  it('uses the started run’s own last day, and shows nothing once finalised', () => {
    // a run made before the start day changed keeps its dates
    show('2026-12-30', false, '2026-12-31');
    expect(screen.getByRole('alert').textContent).toContain('closes at the end of Thu, 31 Dec.');
    const { container } = show('2027-02-01', true);
    expect(container).toBeEmptyDOMElement();
  });
});
