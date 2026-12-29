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
