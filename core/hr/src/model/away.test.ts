import { describe, expect, it } from 'vitest';
import { AWAY_FROM_SHOP_CHIP, awayLine, awayLines, awaySessionMinutes } from './away';

// away-alerts L4.4, L5.1: how away stretches read on the registers
describe('away lines', () => {
  it('reads a stretch with its minutes', () => {
    expect(awayLine({ from: '14:05', to: '14:30' })).toBe('Away 14:05–14:30 (25 min)');
    expect(awaySessionMinutes({ from: '09:55', to: '11:10' })).toBe(75);
  });

  it('reads a stretch that has not ended without minutes', () => {
    expect(awayLine({ from: '14:05', to: null })).toBe('Away from 14:05');
    expect(awayLine({ from: '14:05' })).toBe('Away from 14:05');
    expect(awaySessionMinutes({ from: '14:05' })).toBeNull();
  });

  it('never invents minutes from a bad time', () => {
    expect(awayLine({ from: '14:05', to: 'late' })).toBe('Away 14:05–late');
    expect(awaySessionMinutes({ from: '14:30', to: '14:05' })).toBeNull();
  });

  it('lists every stretch of a row, and nothing for an older backend', () => {
    expect(
      awayLines({
        awaySessions: [
          { from: '11:00', to: '11:20' },
          { from: '17:30', to: null },
        ],
      }),
    ).toEqual(['Away 11:00–11:20 (20 min)', 'Away from 17:30']);
    expect(awayLines({})).toEqual([]);
    expect(awayLines({ awaySessions: null })).toEqual([]);
    expect(AWAY_FROM_SHOP_CHIP).toBe('Away from shop');
  });
});

// employee-shifts S6.3: a night shift's stretch after midnight
describe('night shift away lines', () => {
  it('marks times on the next morning and counts minutes across midnight', () => {
    expect(awayLine({ from: '23:50', to: '00:20' }, '14:00')).toBe(
      'Away 23:50–00:20 (+1) (30 min)',
    );
    expect(awayLine({ from: '02:10', to: null }, '14:00')).toBe('Away from 02:10 (+1)');
    expect(awaySessionMinutes({ from: '23:50', to: '00:20' }, '14:00')).toBe(30);
    expect(
      awayLines({ awaySessions: [{ from: '02:10', to: '02:40' }], nextMorningBefore: '14:00' }),
    ).toEqual(['Away 02:10 (+1)–02:40 (+1) (30 min)']);
  });
});
