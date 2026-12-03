import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRedirectCountdown } from './useRedirectCountdown';

describe('useRedirectCountdown', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts down from 15 and calls onDone once at zero', () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useRedirectCountdown(15, true, onDone));
    expect(result.current).toBe(15);

    act(() => vi.advanceTimersByTime(14000));
    expect(result.current).toBe(1);
    expect(onDone).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(0);
    expect(onDone).toHaveBeenCalledTimes(1);

    act(() => vi.advanceTimersByTime(5000));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('does nothing while inactive, and starts from full when it becomes active', () => {
    const onDone = vi.fn();
    const { result, rerender } = renderHook(
      ({ active }) => useRedirectCountdown(15, active, onDone),
      { initialProps: { active: false } },
    );
    act(() => vi.advanceTimersByTime(30000));
    expect(result.current).toBe(15);
    expect(onDone).not.toHaveBeenCalled();

    rerender({ active: true });
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current).toBe(10);
  });
});
