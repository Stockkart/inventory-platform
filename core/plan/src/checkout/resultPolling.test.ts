import { describe, expect, it } from 'vitest';
import { RESULT_POLL_CAP_MS, RESULT_POLL_MS, resultPollInterval } from './resultPolling';

describe('resultPollInterval', () => {
  it('polls every 3 s while the API says the order can still change', () => {
    expect(RESULT_POLL_MS).toBe(3000);
    expect(resultPollInterval(true, 0, 1000)).toBe(3000);
  });

  it('polls before the first answer arrives', () => {
    expect(resultPollInterval(undefined, 0, 0)).toBe(3000);
  });

  it('stops when the API says the order is settled', () => {
    expect(resultPollInterval(false, 0, 1000)).toBe(false);
  });

  it('stops after 2 minutes', () => {
    expect(RESULT_POLL_CAP_MS).toBe(120000);
    expect(resultPollInterval(true, 0, 119999)).toBe(3000);
    expect(resultPollInterval(true, 0, 120000)).toBe(false);
  });

  it('stops when the first request failed (no order, bad id, server error)', () => {
    expect(resultPollInterval(undefined, 0, 1000, true)).toBe(false);
  });
});
