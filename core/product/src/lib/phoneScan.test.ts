import { describe, expect, it } from 'vitest';
import { cleanPairCode, createScanGate, pairSecretFromHash } from './phoneScan';

describe('createScanGate', () => {
  it('lets a code through once while the camera keeps seeing it', () => {
    const gate = createScanGate(1_500);
    expect(gate('890', 0)).toBe(true);
    expect(gate('890', 100)).toBe(false);
    // each frame that still sees it extends the wait
    expect(gate('890', 1_400)).toBe(false);
    expect(gate('890', 2_800)).toBe(false);
    // scanned again after a real pause: a second unit
    expect(gate('890', 4_400)).toBe(true);
  });

  it('lets a different code through at once', () => {
    const gate = createScanGate(1_500);
    expect(gate('890', 0)).toBe(true);
    expect(gate('123', 10)).toBe(true);
    expect(gate('890', 20)).toBe(true);
  });
});

describe('pairSecretFromHash', () => {
  it('reads the secret after #p=', () => {
    expect(pairSecretFromHash('#p=abc_DEF-123')).toBe('abc_DEF-123');
    expect(pairSecretFromHash('p=xyz')).toBe('xyz');
  });

  it('is null without one', () => {
    expect(pairSecretFromHash('')).toBeNull();
    expect(pairSecretFromHash('#')).toBeNull();
    expect(pairSecretFromHash('#p=')).toBeNull();
    expect(pairSecretFromHash('#other=1')).toBeNull();
  });
});

describe('cleanPairCode', () => {
  it('keeps at most six digits', () => {
    expect(cleanPairCode('123 456')).toBe('123456');
    expect(cleanPairCode('12-34-56-78')).toBe('123456');
    expect(cleanPairCode('ab1')).toBe('1');
  });
});
