// Feature: themes, Property 1: any stored strings read back as a valid mode and accent.
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { THEME_ACCENTS } from './accents';
import {
  LEGACY_THEME_KEY,
  THEME_ACCENT_KEY,
  THEME_MODE_KEY,
  applyTheme,
  parseThemePrefs,
  readThemePrefs,
  resolveTheme,
  writeThemePrefs,
} from './themeStorage';
import { THEME_PRE_PAINT_SCRIPT } from './prePaintScript';

const ACCENT_IDS = THEME_ACCENTS.map((accent) => accent.id);

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-accent');
});

describe('theme storage', () => {
  it('defaults to System and Navy', () => {
    expect(readThemePrefs()).toEqual({ mode: 'system', accent: 'navy' });
  });

  it('round-trips a choice and drops the legacy key', () => {
    localStorage.setItem(LEGACY_THEME_KEY, 'dark');
    writeThemePrefs({ mode: 'light', accent: 'teal' });
    expect(readThemePrefs()).toEqual({ mode: 'light', accent: 'teal' });
    expect(localStorage.getItem(LEGACY_THEME_KEY)).toBeNull();
  });

  it('keeps a Light or Dark choice made before accents existed (R3.5)', () => {
    localStorage.setItem(LEGACY_THEME_KEY, 'dark');
    expect(readThemePrefs()).toEqual({ mode: 'dark', accent: 'navy' });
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
      {
        nil: null,
      },
    );
    fc.assert(
      fc.property(anyValue, anyValue, anyValue, (mode, accent, legacy) => {
        const prefs = parseThemePrefs(mode, accent, legacy);
        expect(['light', 'dark', 'system']).toContain(prefs.mode);
        expect(ACCENT_IDS).toContain(prefs.accent);
        if (mode === 'light' || mode === 'dark' || mode === 'system') {
          expect(prefs.mode).toBe(mode);
        }
        if (ACCENT_IDS.includes(accent as never)) expect(prefs.accent).toBe(accent);
      }),
      { numRuns: 200 },
    );
  });

  it('the pre-paint script applies the same choice as the provider would', () => {
    localStorage.setItem(THEME_MODE_KEY, 'dark');
    localStorage.setItem(THEME_ACCENT_KEY, 'indigo');
    new Function(THEME_PRE_PAINT_SCRIPT)();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-accent')).toBe('indigo');

    localStorage.setItem(THEME_ACCENT_KEY, 'not-an-accent');
    localStorage.setItem(THEME_MODE_KEY, 'light');
    new Function(THEME_PRE_PAINT_SCRIPT)();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-accent')).toBe('navy');
  });
});
