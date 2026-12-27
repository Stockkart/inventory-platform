import { describe, expect, it } from 'vitest';
import {
  NO_BREAK,
  breakDraftFrom,
  breakTimeChange,
  sameBreak,
  validateOwnBreak,
  validateShopBreak,
} from './break-time';
import { formatHoursShort, formatWorked } from './format';

const draft = (breakStart: string, breakMinutes: string, breakBufferMinutes = '') => ({
  breakStart,
  breakMinutes,
  breakBufferMinutes,
});

describe('shop break (R14.1)', () => {
  it('empty is no break and is sent as {} so it clears', () => {
    expect(validateShopBreak(NO_BREAK)).toBeNull();
    expect(breakTimeChange(NO_BREAK)).toEqual({});
  });

  it('sends the three values, an empty buffer as null', () => {
    expect(breakTimeChange(draft('13:00', '45', '10'))).toEqual({
      breakStart: '13:00',
      breakMinutes: 45,
      breakBufferMinutes: 10,
    });
    expect(breakTimeChange(draft('13:00', '45'))).toEqual({
      breakStart: '13:00',
      breakMinutes: 45,
      breakBufferMinutes: null,
    });
  });

  it('uses the server messages', () => {
    expect(validateShopBreak(draft('13:00', '45', '10'))).toBeNull();
    expect(validateShopBreak(draft('', '', '10'))).toBe(
      'Set the break start and length before the buffer',
    );
    expect(validateShopBreak(draft('', '45'))).toBe('Break start must be a time like 13:00');
    expect(validateShopBreak(draft('13:00', ''))).toBe(
      'Break length must be between 5 and 180 minutes',
    );
    expect(validateShopBreak(draft('13:00', '4'))).toBe(
      'Break length must be between 5 and 180 minutes',
    );
    expect(validateShopBreak(draft('13:00', '181'))).toBe(
      'Break length must be between 5 and 180 minutes',
    );
    expect(validateShopBreak(draft('13:00', '45', '61'))).toBe(
      'Break buffer must be between 0 and 60 minutes',
    );
    expect(validateShopBreak(draft('23:00', '50', '10'))).toBe(
      'The break and its buffer must end before midnight',
    );
    expect(validateShopBreak(draft('23:00', '50', '9'))).toBeNull();
  });

  it('knows when the typed break is the stored one', () => {
    const stored = { breakStart: '13:00', breakMinutes: 45, breakBufferMinutes: 0 };
    expect(sameBreak(breakDraftFrom(stored), stored)).toBe(true);
    expect(sameBreak(draft('13:00', '45'), stored)).toBe(true);
    expect(sameBreak(NO_BREAK, stored)).toBe(false);
    expect(sameBreak(NO_BREAK, {})).toBe(true);
    expect(sameBreak(draft('13:00', '30'), stored)).toBe(false);
  });
});

describe('own break (employee override)', () => {
  it('checks each field on its own; empty fields use the shop', () => {
    expect(validateOwnBreak(NO_BREAK)).toBeNull();
    expect(validateOwnBreak(draft('14:00', ''))).toBeNull();
    expect(validateOwnBreak(draft('2pm', ''))).toBe('Own break start must be a time like 13:00');
    expect(validateOwnBreak(draft('', '200'))).toBe(
      'Break length must be between 5 and 180 minutes',
    );
    expect(validateOwnBreak(draft('', '', '90'))).toBe(
      'Break buffer must be between 0 and 60 minutes',
    );
  });
});

describe('hours', () => {
  it('formats worked time long and short', () => {
    expect(formatWorked(495)).toBe('8 h 15 min');
    expect(formatWorked(0)).toBe('0 min');
    expect(formatHoursShort(495)).toBe('8h 15m');
    expect(formatHoursShort(480)).toBe('8h');
    expect(formatHoursShort(45)).toBe('45m');
    expect(formatHoursShort(null)).toBe('');
  });
});
