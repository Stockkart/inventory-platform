import { describe, expect, it, vi } from 'vitest';
import { clampLeft, shouldClamp } from './AnchoredPortal';

describe('clampLeft', () => {
  it('clamps panel inside viewport', () => {
    expect(clampLeft(300, 200, 375)).toBe(167);
  });
  it('keeps left when it fits', () => {
    expect(clampLeft(10, 200, 375)).toBe(10);
  });
  it('wider than viewport pins to margin', () => {
    expect(clampLeft(50, 500, 375)).toBe(8);
  });
  it('leaves a fitting panel within the margin untouched', () => {
    expect(clampLeft(4, 100, 375)).toBe(4);
    expect(clampLeft(270, 100, 375)).toBe(270);
  });
  it('pulls a left overflow to the margin', () => {
    expect(clampLeft(-5, 100, 375)).toBe(8);
  });
});

describe('shouldClamp', () => {
  it('follows the entry-cards media query', () => {
    for (const matches of [true, false]) {
      vi.stubGlobal('matchMedia', () => ({ matches }));
      expect(shouldClamp()).toBe(matches);
    }
    vi.unstubAllGlobals();
  });
  it('is false when matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(shouldClamp()).toBe(false);
    vi.unstubAllGlobals();
  });
});
