/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useNewOrderSound } from './useNewOrderSound';

const resume = vi.fn(() => Promise.resolve());
const start = vi.fn();
const created = vi.fn();

class FakeAudioContext {
  currentTime = 0;
  destination = {};
  resume = resume;
  close = vi.fn(() => Promise.resolve());
  constructor() {
    created();
  }
  createOscillator() {
    return { frequency: { value: 0 }, connect: vi.fn(), start, stop: vi.fn() };
  }
}

describe('useNewOrderSound', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('creates and resumes the audio context on the tap that turns sound on', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const { result } = renderHook(() => useNewOrderSound(0));
    act(() => result.current.setSoundOn(true));
    expect(created).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalled();
  });

  it('beeps only when the waiting count rises while on', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const { result, rerender } = renderHook(({ n }) => useNewOrderSound(n), {
      initialProps: { n: 1 },
    });
    rerender({ n: 2 });
    expect(start).not.toHaveBeenCalled();
    act(() => result.current.setSoundOn(true));
    rerender({ n: 3 });
    expect(start).toHaveBeenCalledTimes(1);
    rerender({ n: 2 });
    expect(start).toHaveBeenCalledTimes(1);
    expect(created).toHaveBeenCalledTimes(1);
  });
});
