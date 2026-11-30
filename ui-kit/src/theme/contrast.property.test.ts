// @vitest-environment node
// Feature: themes, Property 2: every checked text/background pair is readable in every look.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { THEME_ACCENTS } from './accents';
import type { Theme, ThemeAccent } from './types';

/*
 * Resolves tokens.css the way the browser does on <html data-theme data-accent>: the light
 * base, then the dark base, then the accent block, then the dark accent block. Only plain
 * colours and var() chains are resolved; translucent colours are painted over the surface
 * they sit on before measuring.
 */
interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

type Block = Record<string, string>;

function blocks(css: string): { selector: string; decls: Block }[] {
  const out: { selector: string; decls: Block }[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decls: Block = {};
    for (const d of match[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      decls[d[1]] = d[2].replace(/\s+/g, ' ').trim();
    }
    out.push({ selector: match[1].replace(/\s+/g, ' ').trim(), decls });
  }
  return out;
}

function tokenSource(css: string, theme: Theme, accent: ThemeAccent): Block {
  const all = blocks(css);
  const merged: Block = {};
  const apply = (selector: string) => {
    for (const block of all) {
      if (block.selector.split(',').some((part) => part.trim() === selector)) {
        Object.assign(merged, block.decls);
      }
    }
  };
  apply(':root');
  if (theme === 'dark') apply("[data-theme='dark']");
  apply(`[data-accent='${accent}']`);
  if (theme === 'dark') apply(`[data-theme='dark'][data-accent='${accent}']`);
  if (theme === 'dark') apply(":root[data-theme='dark']");
  return merged;
}

function parseColour(value: string): Rgba | null {
  const v = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(v);
  if (fn) {
    const [r, g, b, a = '1'] = fn[1].split(',').map((p) => p.trim());
    return { r: Number(r), g: Number(g), b: Number(b), a: Number(a) };
  }
  return null;
}

function resolveToken(source: Block, name: string, depth = 0): Rgba | null {
  const raw = source[name];
  if (raw === undefined || depth > 10) return null;
  const ref = /^var\((--[\w-]+)\)$/.exec(raw);
  if (ref) return resolveToken(source, ref[1], depth + 1);
  return parseColour(raw);
}

/** Paints `top` over an opaque `bottom`. */
function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top.a;
  return {
    r: top.r * a + bottom.r * (1 - a),
    g: top.g * a + bottom.g * (1 - a),
    b: top.b * a + bottom.b * (1 - a),
    a: 1,
  };
}

function luminance({ r, g, b }: Rgba): number {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** WCAG 2 contrast ratio of two opaque colours. */
function contrast(a: Rgba, b: Rgba): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const ALL_LOOKS: readonly { theme: Theme; accent: ThemeAccent }[] = (
  ['light', 'dark'] as const
).flatMap((theme) => THEME_ACCENTS.map(({ id }) => ({ theme, accent: id })));

const css = readFileSync(resolve(__dirname, 'tokens.css'), 'utf8');

const SURFACES = [
  '--sk-color-bg-canvas',
  '--sk-color-bg-surface',
  '--sk-color-bg-elevated',
  '--sk-color-bg-muted',
  '--sk-color-bg-header',
];
const BODY_TEXT = ['--sk-color-text-primary', '--sk-color-text-secondary', '--sk-color-text-muted'];
const ACCENT_TEXT = ['--sk-color-accent-text', '--sk-color-link'];
const STATUS = ['success', 'warning', 'danger', 'info'];
const FILLS_UNDER_WHITE = [
  '--sk-color-accent',
  '--sk-color-accent-hover',
  '--sk-color-danger',
  '--sk-color-info',
];
const SIDEBAR_STOPS = ['--sk-sidebar-from', '--sk-sidebar-mid', '--sk-sidebar-to'];
const SIDEBAR_TEXT = [
  '--sk-sidebar-text',
  '--sk-sidebar-text-strong',
  '--sk-sidebar-text-muted',
  '--sk-sidebar-active-text',
];

interface Pair {
  text: string;
  /** Background token; translucent ones are painted over `base`. */
  bg: string;
  base?: string;
  min: number;
}

function pairs(): Pair[] {
  const out: Pair[] = [];
  for (const bg of SURFACES) {
    for (const text of [...BODY_TEXT, ...ACCENT_TEXT]) out.push({ text, bg, min: 4.5 });
    for (const s of STATUS) out.push({ text: `--sk-color-${s}-text`, bg, min: 4.5 });
  }
  for (const s of STATUS) {
    out.push({
      text: `--sk-color-${s}-text`,
      bg: `--sk-color-${s}-soft`,
      base: '--sk-color-bg-elevated',
      min: 4.5,
    });
  }
  out.push({
    text: '--sk-color-accent-text',
    bg: '--sk-color-accent-soft',
    base: '--sk-color-bg-elevated',
    min: 4.5,
  });
  for (const bg of FILLS_UNDER_WHITE) out.push({ text: '--sk-color-on-accent', bg, min: 4.5 });
  out.push({ text: '--sk-color-text-inverse', bg: '--sk-color-bg-inverse', min: 4.5 });
  for (const bg of SIDEBAR_STOPS) {
    for (const text of SIDEBAR_TEXT) out.push({ text, bg, min: 4.5 });
  }
  return out;
}

function measure(theme: Theme, accent: ThemeAccent, pair: Pair): number {
  const source = tokenSource(css, theme, accent);
  const text = resolveToken(source, pair.text);
  let bg = resolveToken(source, pair.bg);
  if (!text || !bg) {
    throw new Error(`${pair.text} or ${pair.bg} is not a plain colour in ${theme}/${accent}`);
  }
  if (bg.a < 1) {
    const base = resolveToken(source, pair.base ?? '--sk-color-bg-elevated');
    if (!base) throw new Error(`no base for ${pair.bg}`);
    bg = over(bg, base);
  }
  return contrast(text.a < 1 ? over(text, bg) : text, bg);
}

describe('theme contrast', () => {
  it('lists every accent from accents.ts in tokens.css', () => {
    for (const { id } of THEME_ACCENTS) {
      if (id === 'navy') continue;
      expect(css).toContain(`[data-accent='${id}']`);
      expect(css).toContain(`[data-theme='dark'][data-accent='${id}']`);
    }
  });

  it('every look keeps every checked pair readable', () => {
    const failures: string[] = [];
    for (const look of ALL_LOOKS) {
      for (const pair of pairs()) {
        const ratio = measure(look.theme, look.accent, pair);
        if (ratio < pair.min) {
          failures.push(
            `${look.theme}/${look.accent}: ${pair.text} on ${pair.bg} = ${ratio.toFixed(
              2,
            )} (needs ${pair.min})`,
          );
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('property: any look and any checked pair meets its minimum', () => {
    const all = pairs();
    fc.assert(
      fc.property(fc.constantFrom(...ALL_LOOKS), fc.constantFrom(...all), (look, pair) => {
        return measure(look.theme, look.accent, pair) >= pair.min;
      }),
      { numRuns: 200 },
    );
  });
});
