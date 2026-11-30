// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * Every colour in ui-kit CSS must come from a --sk-* token so it follows the mode and the
 * accent. A colour written straight into a component rule (#fff, rgba(15, 23, 42, 0.04),
 * white) ignores the theme; that is what made dark mode unreadable before. Add a token to
 * theme/tokens.css (both base blocks) instead.
 *
 * Token definitions themselves (`--sk-foo: #fff;`) are allowed anywhere; only property
 * values are checked.
 */
const SRC = resolve(__dirname, '..');
const LITERAL =
  /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|(?<![\w-])(?:white|black|red|green|blue|gray|grey|silver|navy)(?![\w-])/i;

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith('.css') ? [path] : [];
  });
}

function findLiterals(file: string): string[] {
  const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, ' '),
  );
  const found: string[] = [];
  for (const decl of source.matchAll(/([\w-]+)\s*:([^;{}]+);/g)) {
    if (decl[1].startsWith('--') || !LITERAL.test(decl[2])) continue;
    const line = source.slice(0, decl.index).split('\n').length;
    found.push(`${relative(SRC, file)}:${line}: ${decl[0].replace(/\s+/g, ' ').trim()}`);
  }
  return found;
}

/*
 * Dark mode is one ladder of surfaces (page, card, raised). Blending two surface tokens makes
 * an in-between shade that shows as a stray patch in dark mode; use --sk-color-bg-subtle or
 * one of the ladder tokens instead.
 */
const SURFACE_BLEND =
  /color-mix\(in srgb, var\(--sk-color-bg-[\w-]+\)[^,]*, var\(--sk-color-bg-[\w-]+\)/;

function findSurfaceBlends(file: string): string[] {
  const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const found: string[] = [];
  for (const decl of source.matchAll(/(background[\w-]*)\s*:([^;{}]+);/g)) {
    if (SURFACE_BLEND.test(decl[2])) {
      found.push(`${relative(SRC, file)}: ${decl[0].replace(/\s+/g, ' ').trim()}`);
    }
  }
  return found;
}

describe('ui-kit CSS', () => {
  it('never blends two surface colours into a new shade', () => {
    const files = cssFiles(SRC).filter((file) => !file.endsWith(join('theme', 'tokens.css')));
    expect(files.flatMap(findSurfaceBlends)).toEqual([]);
  });

  it('uses theme tokens for every colour', () => {
    const files = cssFiles(SRC).filter((file) => !file.endsWith(join('theme', 'tokens.css')));
    expect(files.length).toBeGreaterThan(10);
    expect(files.flatMap(findLiterals)).toEqual([]);
  });
});
