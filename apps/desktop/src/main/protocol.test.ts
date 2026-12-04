import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import * as path from 'node:path';
import { resolveRequest } from './protocol';

const ROOT = path.resolve('/srv/app/build/client');
const FILES = new Set([
  path.join(ROOT, 'index.html'),
  path.join(ROOT, 'assets', 'App-abc123.js'),
  path.join(ROOT, 'assets', 'icons', 'favicon-32.png'),
  path.join(ROOT, 'robots.txt'),
]);
const exists = (p: string) => FILES.has(p);

describe('resolveRequest', () => {
  it('serves an existing file, immutable under /assets', () => {
    expect(resolveRequest(ROOT, '/assets/App-abc123.js', exists)).toEqual({
      kind: 'file',
      filePath: path.join(ROOT, 'assets', 'App-abc123.js'),
      immutable: true,
    });
    expect(resolveRequest(ROOT, '/robots.txt', exists)).toMatchObject({
      kind: 'file',
      immutable: false,
    });
    expect(resolveRequest(ROOT, '/assets/icons/favicon-32.png?v=2', exists)).toMatchObject({
      kind: 'file',
    });
  });

  it('answers routes with index.html (the SPA fallback)', () => {
    for (const route of [
      '/',
      '/login',
      '/dashboard/sell',
      '/dashboard/hr/payroll/',
      '/plans?tab=yearly',
    ]) {
      expect(resolveRequest(ROOT, route, exists)).toEqual({
        kind: 'spa',
        filePath: path.join(ROOT, 'index.html'),
      });
    }
  });

  it('answers 404 for missing files, never index.html', () => {
    expect(resolveRequest(ROOT, '/assets/missing.js', exists)).toEqual({ kind: 'not-found' });
    expect(resolveRequest(ROOT, '/favicon.ico', exists)).toEqual({ kind: 'not-found' });
  });

  it('never leaves the root', () => {
    for (const attempt of [
      '/../package.json',
      '/assets/../../etc/passwd',
      '/%2e%2e/%2e%2e/etc/passwd',
      '/..%5c..%5cwindows',
      '/a\0b',
    ]) {
      const r = resolveRequest(ROOT, attempt, () => true);
      expect(
        r.kind === 'not-found' ||
          (r.kind !== 'not-found' && r.filePath.startsWith(ROOT + path.sep)),
      ).toBe(true);
    }
  });

  // Feature: desktop-app, Property 2: whatever the request path, the file served is inside the
  // renderer root (or the answer is 404 / index.html).
  it('stays inside the root for any path', () => {
    const segment = fc.oneof(
      fc.constantFrom(
        '..',
        '.',
        'assets',
        'index.html',
        'dashboard',
        '%2e%2e',
        '..%2f',
        'a.js',
        '',
      ),
      fc.string({ minLength: 1, maxLength: 8 }),
    );
    const requestPath = fc.array(segment, { maxLength: 6 }).map((s) => '/' + s.join('/'));
    fc.assert(
      fc.property(requestPath, (p) => {
        const r = resolveRequest(ROOT, p, () => true);
        if (r.kind === 'not-found') return true;
        return r.filePath === ROOT || r.filePath.startsWith(ROOT + path.sep);
      }),
      { numRuns: 500 },
    );
  });
});
