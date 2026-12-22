import { act, renderHook } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ENTRY_LAYOUT_ATTR,
  ENTRY_LAYOUT_BOOT_SCRIPT,
  ENTRY_LAYOUT_STORAGE_KEY,
  getEntryLayout,
  setEntryLayout,
  useEntryLayout,
} from './entryLayout';

let store: Record<string, string>;
let matches: boolean;
let mqlListeners: Array<() => void>;

beforeEach(() => {
  store = {};
  matches = false;
  mqlListeners = [];
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      get matches() {
        return matches;
      },
      addEventListener: (_: string, fn: () => void) => mqlListeners.push(fn),
      removeEventListener: (_: string, fn: () => void) => {
        mqlListeners = mqlListeners.filter((l) => l !== fn);
      },
    })),
  );
  document.documentElement.removeAttribute(ENTRY_LAYOUT_ATTR);
});

afterEach(() => vi.unstubAllGlobals());

describe('getEntryLayout', () => {
  it('returns saved value', () => {
    store[ENTRY_LAYOUT_STORAGE_KEY] = 'cards';
    expect(getEntryLayout()).toBe('cards');
  });

  it('ignores invalid saved value', () => {
    store[ENTRY_LAYOUT_STORAGE_KEY] = 'wat';
    expect(getEntryLayout()).toBe('grid');
  });

  it('is grid without matchMedia, and the hook mounts', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(getEntryLayout()).toBe('grid');
    expect(renderHook(() => useEntryLayout()).result.current).toBe('grid');
  });
  it('falls back to media when nothing saved', () => {
    matches = true;
    expect(getEntryLayout()).toBe('cards');
    matches = false;
    expect(getEntryLayout()).toBe('grid');
  });

  it('falls back when storage throws', () => {
    matches = true;
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(getEntryLayout()).toBe('cards');
  });
});

describe('setEntryLayout', () => {
  it('setEntryLayout(null) removes key and attribute', () => {
    setEntryLayout('cards');
    expect(store[ENTRY_LAYOUT_STORAGE_KEY]).toBe('cards');
    expect(document.documentElement.getAttribute(ENTRY_LAYOUT_ATTR)).toBe('cards');
    setEntryLayout(null);
    expect(ENTRY_LAYOUT_STORAGE_KEY in store).toBe(false);
    expect(document.documentElement.hasAttribute(ENTRY_LAYOUT_ATTR)).toBe(false);
  });
});

describe('useEntryLayout', () => {
  it('is grid on first render then reads layout after mount', () => {
    matches = true;
    const seen: string[] = [];
    renderHook(() => {
      const v = useEntryLayout();
      seen.push(v);
      return v;
    });
    expect(seen[0]).toBe('grid');
    expect(seen[seen.length - 1]).toBe('cards');
  });

  it('updates on media change without remount', () => {
    let mounts = 0;
    const { result } = renderHook(() => {
      useEffect(() => {
        mounts += 1;
      }, []);
      return useEntryLayout();
    });
    expect(result.current).toBe('grid');
    matches = true;
    act(() => mqlListeners.forEach((l) => l()));
    expect(result.current).toBe('cards');
    expect(mounts).toBe(1);
  });

  it('updates when another tab changes the key', () => {
    const { result } = renderHook(() => useEntryLayout());
    store[ENTRY_LAYOUT_STORAGE_KEY] = 'cards';
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: ENTRY_LAYOUT_STORAGE_KEY }));
    });
    expect(result.current).toBe('cards');
  });

  it('mirrors the attribute when another tab chooses', () => {
    renderHook(() => useEntryLayout());
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: ENTRY_LAYOUT_STORAGE_KEY, newValue: 'cards' }),
      );
    });
    expect(document.documentElement.getAttribute(ENTRY_LAYOUT_ATTR)).toBe('cards');
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: ENTRY_LAYOUT_STORAGE_KEY, newValue: null }),
      );
    });
    expect(document.documentElement.hasAttribute(ENTRY_LAYOUT_ATTR)).toBe(false);
  });

  it('updates on sk-entry-layout-change', () => {
    const { result } = renderHook(() => useEntryLayout());
    act(() => setEntryLayout('cards'));
    expect(result.current).toBe('cards');
  });
});

describe('boot script', () => {
  it('sets attribute from storage', () => {
    store[ENTRY_LAYOUT_STORAGE_KEY] = 'cards';
    new Function(ENTRY_LAYOUT_BOOT_SCRIPT)();
    expect(document.documentElement.getAttribute(ENTRY_LAYOUT_ATTR)).toBe('cards');
  });
});
