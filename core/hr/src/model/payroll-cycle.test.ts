import { describe, expect, it } from 'vitest';

import { addDays, cycleState, cycleTimeline, todayInIndia } from './payroll-cycle';

describe('payroll cycle (payroll-cycle P1–P4)', () => {
  it('closes on the cycle’s last day, reminds before it and reviews after it', () => {
    // start day 26: December = 26 Nov – 25 Dec
    expect(cycleTimeline('2026-12', 26, 2, 3)).toEqual({
      from: '2026-11-26',
      closesOn: '2026-12-25',
      remindOn: '2026-12-23',
      reviewBy: '2026-12-28',
    });
    // calendar month, defaults (2 and 3), review runs into the next year
    expect(cycleTimeline('2026-12', 1, null, null)).toEqual({
      from: '2026-12-01',
      closesOn: '2026-12-31',
      remindOn: '2026-12-29',
      reviewBy: '2027-01-03',
    });
    expect(cycleTimeline('2026-12', 1, 0, 3).remindOn).toBeNull();
  });

  it('is open to its last day, then in review, then overdue; finalised wins', () => {
    const t = cycleTimeline('2026-12', 26, 2, 3);
    expect(cycleState(t, '2026-12-25', false)).toBe('OPEN');
    expect(cycleState(t, '2026-12-26', false)).toBe('IN_REVIEW');
    expect(cycleState(t, '2026-12-28', false)).toBe('IN_REVIEW');
    expect(cycleState(t, '2026-12-29', false)).toBe('REVIEW_OVERDUE');
    expect(cycleState(t, '2026-12-29', true)).toBe('FINALISED');
  });

  it('adds days across months and gives today in India', () => {
    expect(addDays('2026-02-27', 3)).toBe('2026-03-02');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    // 20:00 UTC on 31 Dec is already 1 Jan in India
    expect(todayInIndia(new Date('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
  });
});
