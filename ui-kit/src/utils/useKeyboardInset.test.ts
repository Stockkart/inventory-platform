import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useKeyboardInset } from './useKeyboardInset';

const PROP = '--sk-keyboard-inset';
const read = () => document.documentElement.style.getPropertyValue(PROP);

function stubViewport(height: number, offsetTop = 0) {
  const vv = Object.assign(new EventTarget(), { height, offsetTop });
  Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
  return vv;
}

describe('useKeyboardInset', () => {
  beforeEach(() => {
    document.documentElement.style.removeProperty(PROP);
  });
  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
  });

  it('sets keyboard inset from visualViewport', () => {
    const vv = stubViewport(400);
    renderHook(() => useKeyboardInset(true));
    expect(read()).toBe('400px');
    vv.height = 300;
    act(() => {
      vv.dispatchEvent(new Event('resize'));
    });
    expect(read()).toBe('500px');
  });

  it('removes listeners on last unmount', () => {
    const vv = stubViewport(400);
    const { unmount } = renderHook(() => useKeyboardInset(true));
    unmount();
    vv.height = 300;
    vv.dispatchEvent(new Event('resize'));
    expect(read()).toBe('');
  });

  it('clears on unmount', () => {
    const vv = stubViewport(400);
    const { unmount } = renderHook(() => useKeyboardInset(true));
    act(() => {
      vv.dispatchEvent(new Event('resize'));
    });
    unmount();
    expect(read()).toBe('');
  });

  it('two users: first unmount keeps the inset, last unmount clears it', () => {
    const vv = stubViewport(400);
    const a = renderHook(() => useKeyboardInset(true));
    const b = renderHook(() => useKeyboardInset(true));
    act(() => {
      vv.dispatchEvent(new Event('resize'));
    });
    a.unmount();
    expect(read()).toBe('400px');
    b.unmount();
    expect(read()).toBe('');
  });

  it('no-op without visualViewport', () => {
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
    const { unmount } = renderHook(() => useKeyboardInset(true));
    expect(read()).toBe('');
    unmount();
  });
});
