import { describe, expect, it } from 'vitest';
import type { AttendanceRowResponse } from './attendance.types';
import {
  buildSaveRows,
  chunkRows,
  draftChanged,
  draftFromRow,
  formatSessions,
  markReasonFields,
  nextMorningFlags,
  noSessions,
  rowSessions,
  validateDraft,
  validateMarkReason,
} from './attendance-draft';
import {
  formatDayRange,
  formatDayShort,
  formatDays,
  formatMinutes,
  isBlankFutureCell,
} from './format';
import { leaveYearOf, recentLeaveYears } from './leave-year';

function row(over: Partial<AttendanceRowResponse> = {}): AttendanceRowResponse {
  return {
    employeeId: 'e1',
    code: 'EMP-001',
    name: 'Ravi',
    date: '2026-10-06',
    status: 'UNMARKED',
    source: 'NONE',
    halfDayLeave: false,
    late: false,
    overtimeMinutes: 0,
    autoHalfDay: false,
    locked: false,
    ...over,
  };
}

describe('buildSaveRows', () => {
  const D = '2026-10-06';

  it('sends only changed rows', () => {
    const a = row({ employeeId: 'a' });
    const b = row({ employeeId: 'b', status: 'PRESENT', source: 'MARK', inTime: '09:00' });
    const c = row({ employeeId: 'c' });
    const drafts = {
      a: { ...draftFromRow(a), status: 'PRESENT' as const, sessions: [{ in: '09:15', out: '' }] },
      b: draftFromRow(b), // untouched copy
    };
    expect(buildSaveRows(D, [a, b, c], drafts)).toEqual([
      { employeeId: 'a', date: D, status: 'PRESENT', inTime: '09:15', outTime: null, note: null },
    ]);
  });

  it('clears with UNMARKED and drops times for statuses without them', () => {
    const a = row({ employeeId: 'a', status: 'PRESENT', source: 'MARK', inTime: '09:00' });
    const b = row({ employeeId: 'b', status: 'PRESENT', source: 'MARK', inTime: '09:00' });
    const out = buildSaveRows(D, [a, b], {
      a: { status: 'UNMARKED', sessions: [{ in: '', out: '' }], note: '' },
      b: { status: 'ABSENT', sessions: [{ in: '09:00', out: '' }], note: ' sick ' },
    });
    expect(out).toEqual([
      { employeeId: 'a', date: D, status: 'UNMARKED', inTime: null, outTime: null, note: null },
      { employeeId: 'b', date: D, status: 'ABSENT', inTime: null, outTime: null, note: 'sick' },
    ]);
  });

  it('never sends full-day leave rows or Leave drafts', () => {
    const onLeave = row({ employeeId: 'a', status: 'LEAVE', source: 'LEAVE' });
    const other = row({ employeeId: 'b' });
    expect(
      buildSaveRows(D, [onLeave, other], {
        a: { status: 'PRESENT', sessions: [{ in: '', out: '' }], note: '' },
        b: { status: 'LEAVE', sessions: [{ in: '', out: '' }], note: '' },
      }),
    ).toEqual([]);
  });

  it('edits the other half on half-day leave', () => {
    const half = row({
      status: 'LEAVE',
      source: 'LEAVE',
      halfDayLeave: true,
      otherHalf: 'UNMARKED',
    });
    expect(draftFromRow(half).status).toBe('UNMARKED');
    expect(
      buildSaveRows(D, [half], { e1: { status: 'PRESENT', sessions: noSessions(), note: '' } }),
    ).toHaveLength(1);
  });

  it('chunks at 500 and validates times and note length', () => {
    expect(chunkRows(Array.from({ length: 1001 }, (_, i) => i)).map((c) => c.length)).toEqual([
      500, 500, 1,
    ]);
    expect(
      validateDraft({ status: 'PRESENT', sessions: [{ in: '10:00', out: '09:00' }], note: '' }),
    ).toBe('Out-time must be after in-time on the same day');
    expect(
      validateDraft({ status: 'ABSENT', sessions: [{ in: '10:00', out: '09:00' }], note: '' }),
    ).toBe(null);
    expect(
      validateDraft({ status: 'ABSENT', sessions: noSessions(), note: 'x'.repeat(201) }),
    ).toMatch(/200/);
  });
});

describe('several check-ins a day (R13.6)', () => {
  const D = '2026-12-26';
  const TWO = [
    { in: '09:02', out: '13:01' },
    { in: '13:48', out: '18:10' },
  ];

  it('reads stored sessions, else the one in/out of an older day, else one blank pair', () => {
    expect(draftFromRow(row({ status: 'PRESENT', sessions: TWO })).sessions).toEqual(TWO);
    expect(
      draftFromRow(row({ status: 'PRESENT', sessions: [], inTime: '09:00', outTime: null }))
        .sessions,
    ).toEqual([{ in: '09:00', out: '' }]);
    expect(draftFromRow(row()).sessions).toEqual([{ in: '', out: '' }]);
    expect(rowSessions(row({ inTime: '09:00', outTime: '18:00' }))).toEqual([
      { in: '09:00', out: '18:00' },
    ]);
  });

  it('formats sessions, an open last one as "from"', () => {
    expect(formatSessions([...TWO, { in: '19:00', out: null }])).toBe(
      '09:02–13:01, 13:48–18:10, from 19:00',
    );
    expect(formatSessions(null)).toBe('');
  });

  it('sends several pairs as sessions and one pair as in/out', () => {
    const a = row({ employeeId: 'a' });
    const b = row({ employeeId: 'b', status: 'PRESENT', source: 'MARK', sessions: TWO });
    const out = buildSaveRows(D, [a, b], {
      a: {
        status: 'PRESENT',
        sessions: [
          { in: '09:00', out: '13:00' },
          { in: '', out: '' },
          { in: '13:45', out: '' },
        ],
        note: '',
      },
      b: { status: 'PRESENT', sessions: [TWO[0]], note: '' },
    });
    expect(out).toEqual([
      {
        employeeId: 'a',
        date: D,
        status: 'PRESENT',
        inTime: null,
        outTime: null,
        note: null,
        sessions: [
          { in: '09:00', out: '13:00' },
          { in: '13:45', out: null },
        ],
      },
      {
        employeeId: 'b',
        date: D,
        status: 'PRESENT',
        inTime: '09:02',
        outTime: '13:01',
        note: null,
      },
    ]);
  });

  it('an added blank pair is not a change', () => {
    const b = row({ status: 'PRESENT', source: 'MARK', sessions: TWO });
    expect(draftChanged(b, { ...draftFromRow(b), sessions: [...TWO, { in: '', out: '' }] })).toBe(
      false,
    );
  });

  it('checks the server rules for several sessions', () => {
    const check = (sessions: { in: string; out: string }[]) =>
      validateDraft({ status: 'PRESENT', sessions, note: '' });
    expect(check(TWO)).toBeNull();
    expect(
      check([
        { in: '09:00', out: '13:00' },
        { in: '13:45', out: '' },
      ]),
    ).toBeNull();
    expect(
      check([
        { in: '', out: '13:00' },
        { in: '13:45', out: '18:00' },
      ]),
    ).toBe('Every session needs a check-in time');
    expect(
      check([
        { in: '09:00', out: '' },
        { in: '13:45', out: '18:00' },
      ]),
    ).toBe('Only the last session may be without a check-out time');
    expect(
      check([
        { in: '09:00', out: '13:00' },
        { in: '12:00', out: '18:00' },
      ]),
    ).toBe('Each time must be after the one before (no overnight sessions)');
    expect(
      check(
        Array.from({ length: 11 }, (_, i) => ({
          in: `${String(i + 8).padStart(2, '0')}:00`,
          out: `${String(i + 8).padStart(2, '0')}:30`,
        })),
      ),
    ).toBe('A day may have at most 10 sessions');
    // Sessions only count for Present and Half-day.
    expect(
      validateDraft({ status: 'ABSENT', sessions: [{ in: '', out: '13:00' }, TWO[1]], note: '' }),
    ).toBeNull();
  });
});

describe('hand-mark reason (R7.3–R7.4)', () => {
  it('needs a quick pick; any pick but Other is enough on its own', () => {
    expect(validateMarkReason(null, 'anything')).not.toBeNull();
    expect(validateMarkReason('FORGOT_PHONE', '')).toBeNull();
    expect(validateMarkReason('NO_NETWORK', '   ')).toBeNull();
  });

  it('Other needs 1–200 characters after trimming', () => {
    expect(validateMarkReason('OTHER', '')).not.toBeNull();
    expect(validateMarkReason('OTHER', ' \n\t ')).not.toBeNull();
    expect(validateMarkReason('OTHER', 'x')).toBeNull();
    expect(validateMarkReason('OTHER', 'x'.repeat(200))).toBeNull();
    expect(validateMarkReason('OTHER', ` ${'x'.repeat(200)} `)).toBeNull();
    expect(validateMarkReason('OTHER', 'x'.repeat(201))).not.toBeNull();
  });

  it('sends the text only with Other, trimmed', () => {
    expect(markReasonFields('FORGOT_PHONE', 'ignored')).toEqual({
      reason: 'FORGOT_PHONE',
      reasonText: null,
    });
    expect(markReasonFields('OTHER', '  late bus  ')).toEqual({
      reason: 'OTHER',
      reasonText: 'late bus',
    });
  });
});

describe('formatting', () => {
  it('shows days like "Mon, 6 Oct"', () => {
    expect(formatDayShort('2026-10-06')).toBe('Tue, 6 Oct');
    expect(formatDayShort('2025-10-06')).toBe('Mon, 6 Oct');
    expect(formatDayRange('2025-10-06', '2025-10-08')).toBe('Mon, 6 Oct – Wed, 8 Oct');
    expect(formatDays(1)).toBe('1 day');
    expect(formatDays(1.5)).toBe('1.5 days');
    expect(formatDays(null)).toBe('No limit');
    expect(formatMinutes(510)).toBe('8 h 30 min');
  });
});

describe('leave years', () => {
  it('matches the backend names', () => {
    expect(leaveYearOf('2026-03-31', 'APRIL')).toBe('2025-26');
    expect(leaveYearOf('2026-04-01', 'APRIL')).toBe('2026-27');
    expect(leaveYearOf('2026-03-31', 'JANUARY')).toBe('2026');
    expect(recentLeaveYears('2026-05-01', 'APRIL')).toEqual(['2026-27', '2025-26', '2024-25']);
    expect(recentLeaveYears('2026-05-01', null, 2)).toEqual(['2026', '2025']);
  });
});

describe('isBlankFutureCell (run F8)', () => {
  it('is true only for a server-flagged future Unmarked day', () => {
    expect(isBlankFutureCell({ status: 'UNMARKED', future: true })).toBe(true);
    expect(isBlankFutureCell({ status: 'HOLIDAY', future: true })).toBe(false);
    expect(isBlankFutureCell({ status: 'LEAVE', future: true })).toBe(false);
    expect(isBlankFutureCell({ status: 'UNMARKED' })).toBe(false);
    expect(isBlankFutureCell({ status: 'UNMARKED', future: null })).toBe(false);
  });
});

// employee-shifts S6.3, S6.5: night shifts read times after midnight as the next morning
describe('night shift times', () => {
  it('marks times on the next morning with (+1)', () => {
    expect(formatSessions([{ in: '22:05', out: '06:10' }], '14:00')).toBe('22:05–06:10 (+1)');
    expect(formatSessions([{ in: '00:30', out: null }], '14:00')).toBe('from 00:30 (+1)');
    expect(
      formatSessions(
        [
          { in: '22:00', out: '23:50' },
          { in: '00:40', out: '06:00' },
        ],
        '14:00',
      ),
    ).toBe('22:00–23:50, 00:40 (+1)–06:00 (+1)');
    // same-day hours: as before
    expect(formatSessions([{ in: '09:00', out: '18:00' }], null)).toBe('09:00–18:00');
  });

  it('reads a time earlier than the one before as the next morning', () => {
    expect(nextMorningFlags(['23:00', '15:00'], '14:00')).toEqual([false, true]);
    expect(nextMorningFlags(['22:00', '06:00'], null)).toEqual([false, false]);
  });

  it('lets an out-time earlier than the in-time through only with night hours', () => {
    const night = {
      status: 'PRESENT' as const,
      sessions: [{ in: '22:05', out: '06:10' }],
      note: '',
    };
    expect(validateDraft(night, '14:00')).toBeNull();
    expect(validateDraft(night)).toBe('Out-time must be after in-time on the same day');
    expect(
      validateDraft(
        { status: 'PRESENT', sessions: [{ in: '06:10', out: '05:00' }], note: '' },
        '14:00',
      ),
    ).toBe('Out-time must be after in-time');
    expect(
      validateDraft(
        {
          status: 'PRESENT',
          sessions: [
            { in: '22:00', out: '02:00' },
            { in: '01:00', out: '06:00' },
          ],
          note: '',
        },
        '14:00',
      ),
    ).toBe(
      'Each time must be after the one before (night hours: a time before 14:00 is the next morning)',
    );
  });
});
