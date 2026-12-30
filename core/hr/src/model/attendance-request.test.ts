// Feature: employee-shifts S6.3, S6.5. The approval dialog reads a night request's times with the
// row's morning cutoff, like the manual mark form.
import { describe, expect, it } from 'vitest';
import { requestTimesText, validateRequestTimes } from './attendance-request';

describe('requestTimesText', () => {
  it('reads same-day times as before', () => {
    expect(requestTimesText('09:10', '18:30')).toBe('in 09:10 · out 18:30');
    expect(requestTimesText(null, '18:30')).toBe('out 18:30');
    expect(requestTimesText('22:00', '06:00', null)).toBe('in 22:00 · out 06:00');
  });

  it('marks a time on the next morning with (+1)', () => {
    expect(requestTimesText('22:00', '06:00', '14:00')).toBe('in 22:00 · out 06:00 (+1)');
    expect(requestTimesText('00:30', '06:00', '14:00')).toBe('in 00:30 (+1) · out 06:00 (+1)');
    expect(requestTimesText(null, '06:00', '14:00')).toBe('out 06:00 (+1)');
  });
});

describe('validateRequestTimes', () => {
  it('keeps the same-day rules and messages', () => {
    expect(validateRequestTimes('', '')).toBe(
      'Give the check-in time, the check-out time, or both.',
    );
    expect(validateRequestTimes('9:00', '')).toBe('Times must look like 09:30.');
    expect(validateRequestTimes('22:00', '06:00')).toBe('Check-out must be after check-in.');
    expect(validateRequestTimes('09:00', '09:00')).toBe('Check-out must be after check-in.');
    expect(validateRequestTimes('09:00', '18:00')).toBeNull();
  });

  it('reads an earlier check-out as the next morning with night hours', () => {
    expect(validateRequestTimes('22:00', '05:30', '14:00')).toBeNull();
    expect(validateRequestTimes('01:00', '06:00', '14:00')).toBeNull();
    expect(validateRequestTimes('22:00', '22:00', '14:00')).toBe(
      'Check-out must be after check-in.',
    );
    // a check-in on the next morning and a check-out before it
    expect(validateRequestTimes('06:00', '05:00', '14:00')).toBe(
      'Check-out must be after check-in.',
    );
  });
});
