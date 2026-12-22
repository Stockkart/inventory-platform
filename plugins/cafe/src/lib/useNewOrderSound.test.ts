/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { installMemoryLocalStorage } from '../testing/memoryStorage';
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
  beforeEach(installMemoryLocalStorage);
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

  it('stays on when the cashier comes back to the screen', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const first = renderHook(() => useNewOrderSound(0));
    act(() => first.result.current.setSoundOn(true));
    first.unmount();

    const { result, rerender } = renderHook(({ n }) => useNewOrderSound(n), {
      initialProps: { n: 1 },
    });
    expect(result.current.soundOn).toBe(true);
    // no tap yet on this visit: the first one on the page unlocks the audio
    act(() => void window.dispatchEvent(new Event('pointerdown')));
    rerender({ n: 2 });
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('stays off after the cashier turned it off', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const first = renderHook(() => useNewOrderSound(0));
    act(() => first.result.current.setSoundOn(true));
    act(() => first.result.current.setSoundOn(false));
    first.unmount();

    const { result } = renderHook(() => useNewOrderSound(0));
    expect(result.current.soundOn).toBe(false);
  });

  it('starts off for a browser that never chose', () => {
    const { result } = renderHook(() => useNewOrderSound(0));
    expect(result.current.soundOn).toBe(false);
  });
});
