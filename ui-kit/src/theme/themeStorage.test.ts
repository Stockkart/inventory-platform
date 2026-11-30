// Feature: themes, Property 1: any stored strings read back as a valid mode and accent.
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { THEME_ACCENTS } from './accents';
import {
  LEGACY_THEME_KEY,
  THEME_ACCENT_KEY,
  THEME_MODE_KEY,
  THEME_SCOPE_KEY,
  applyTheme,
  isThemeStorageKey,
  parseThemePrefs,
  readThemePrefs,
  resolveTheme,
  scopedThemeKey,
  setActiveThemeScope,
  themeScope,
  writeThemePrefs,
} from './themeStorage';
import { THEME_PRE_PAINT_SCRIPT } from './prePaintScript';

const ACCENT_IDS = THEME_ACCENTS.map((accent) => accent.id);
const RAVI_SHOP_A = themeScope('ravi', 'shop-a') as string;
const RAVI_SHOP_B = themeScope('ravi', 'shop-b') as string;
const ASHA_SHOP_A = themeScope('asha', 'shop-a') as string;

function runPrePaint() {
  new Function(THEME_PRE_PAINT_SCRIPT)();
  const root = document.documentElement;
  return { theme: root.getAttribute('data-theme'), accent: root.getAttribute('data-accent') };
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-accent');
});

describe('theme storage', () => {
  it('defaults to Dark and Navy, signed in or not', () => {
    expect(readThemePrefs()).toEqual({ mode: 'dark', accent: 'navy' });
    expect(readThemePrefs(RAVI_SHOP_A)).toEqual({ mode: 'dark', accent: 'navy' });
  });

  it('ignores a choice from the old toggle, and drops it on the next save', () => {
    localStorage.setItem(LEGACY_THEME_KEY, 'light');
    expect(readThemePrefs()).toEqual({ mode: 'dark', accent: 'navy' });
    expect(readThemePrefs(RAVI_SHOP_A)).toEqual({ mode: 'dark', accent: 'navy' });
    writeThemePrefs({ mode: 'light', accent: 'teal' }, RAVI_SHOP_A);
    expect(localStorage.getItem(LEGACY_THEME_KEY)).toBeNull();
  });

  it('keeps one choice per user + shop, apart from the device-wide one', () => {
    writeThemePrefs({ mode: 'light', accent: 'teal' }, RAVI_SHOP_A);
    writeThemePrefs({ mode: 'system', accent: 'rose' }, RAVI_SHOP_B);
    writeThemePrefs({ mode: 'dark', accent: 'amber' });

    expect(readThemePrefs(RAVI_SHOP_A)).toEqual({ mode: 'light', accent: 'teal' });
    expect(readThemePrefs(RAVI_SHOP_B)).toEqual({ mode: 'system', accent: 'rose' });
    // Another user in the same shop has not chosen yet.
    expect(readThemePrefs(ASHA_SHOP_A)).toEqual({ mode: 'dark', accent: 'navy' });
    expect(readThemePrefs()).toEqual({ mode: 'dark', accent: 'amber' });
    expect(localStorage.getItem(scopedThemeKey(RAVI_SHOP_A))).toBe(
      JSON.stringify({ mode: 'light', accent: 'teal' }),
    );
  });

  it('has a scope only with both a user and a shop', () => {
    expect(themeScope('ravi', 'shop-a')).toBe('ravi:shop-a');
    expect(themeScope('ravi', null)).toBeNull();
    expect(themeScope(null, 'shop-a')).toBeNull();
    expect(themeScope(undefined, undefined)).toBeNull();
  });

  it('falls back to the default on a broken saved value', () => {
    localStorage.setItem(scopedThemeKey(RAVI_SHOP_A), '{not json');
    expect(readThemePrefs(RAVI_SHOP_A)).toEqual({ mode: 'dark', accent: 'navy' });
    localStorage.setItem(scopedThemeKey(RAVI_SHOP_A), JSON.stringify({ mode: 'blue', accent: 1 }));
    expect(readThemePrefs(RAVI_SHOP_A)).toEqual({ mode: 'dark', accent: 'navy' });
  });

  it('records and clears the signed-in user + shop', () => {
    setActiveThemeScope(RAVI_SHOP_A);
    expect(localStorage.getItem(THEME_SCOPE_KEY)).toBe(RAVI_SHOP_A);
    setActiveThemeScope(null);
    expect(localStorage.getItem(THEME_SCOPE_KEY)).toBeNull();
  });

  it('follows another tab only for the keys of the current scope', () => {
    expect(isThemeStorageKey(scopedThemeKey(RAVI_SHOP_A), RAVI_SHOP_A)).toBe(true);
    expect(isThemeStorageKey(scopedThemeKey(RAVI_SHOP_B), RAVI_SHOP_A)).toBe(false);
    expect(isThemeStorageKey(THEME_MODE_KEY, RAVI_SHOP_A)).toBe(false);
    expect(isThemeStorageKey(THEME_MODE_KEY, null)).toBe(true);
    expect(isThemeStorageKey(THEME_ACCENT_KEY, null)).toBe(true);
    expect(isThemeStorageKey(null, RAVI_SHOP_A)).toBe(true);
  });

  it('resolves System from the device preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('writes the theme onto <html>', () => {
    applyTheme('dark', 'rose');
    const root = document.documentElement;
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-accent')).toBe('rose');
    expect(root.style.colorScheme).toBe('dark');
  });

  it('property: any stored strings parse to a valid mode and accent', () => {
    const anyValue = fc.option(
      fc.oneof(fc.string(), fc.constantFrom(...ACCENT_IDS, 'light', 'dark', 'system')),
      { nil: null },
    );
    fc.assert(
      fc.property(anyValue, anyValue, (mode, accent) => {
        const prefs = parseThemePrefs(mode, accent);
        expect(['light', 'dark', 'system']).toContain(prefs.mode);
        expect(ACCENT_IDS).toContain(prefs.accent);
        expect(prefs.mode).toBe(
          mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'dark',
        );
        expect(prefs.accent).toBe(ACCENT_IDS.includes(accent as never) ? accent : 'navy');
      }),
      { numRuns: 200 },
    );
  });

  it('the pre-paint script applies the same choice as the provider would', () => {
    // Nothing saved: Dark / Navy.
    expect(runPrePaint()).toEqual({ theme: 'dark', accent: 'navy' });

    // Signed out: the device-wide choice.
    writeThemePrefs({ mode: 'light', accent: 'indigo' });
    expect(runPrePaint()).toEqual({ theme: 'light', accent: 'indigo' });

    // Signed in: that user + shop's choice, not the device one.
    writeThemePrefs({ mode: 'dark', accent: 'teal' }, RAVI_SHOP_A);
    setActiveThemeScope(RAVI_SHOP_A);
    expect(runPrePaint()).toEqual({ theme: 'dark', accent: 'teal' });

    // Signed in where nothing is saved yet: the default.
    setActiveThemeScope(ASHA_SHOP_A);
    expect(runPrePaint()).toEqual({ theme: 'dark', accent: 'navy' });

    // A broken value never throws.
    localStorage.setItem(scopedThemeKey(ASHA_SHOP_A), '{oops');
    expect(runPrePaint()).toEqual({ theme: 'dark', accent: 'navy' });
  });
});
