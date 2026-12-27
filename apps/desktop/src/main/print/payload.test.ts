import { describe, expect, it } from 'vitest';
import { isRequest } from './payload';

const pdf = { type: 'bill', title: 'INV-1', content: { kind: 'pdf', bytes: new Uint8Array([1]) } };
const html = {
  type: 'label',
  title: 'Labels',
  content: { kind: 'html', html: '<p>x</p>', page: { widthMm: 79, heightMm: 38 } },
};

describe('isRequest', () => {
  it('accepts a PDF job and an HTML job with a page size', () => {
    expect(isRequest(pdf)).toBe(true);
    expect(isRequest(html)).toBe(true);
  });
  it('refuses anything else', () => {
    expect(isRequest(null)).toBe(false);
    expect(isRequest({ ...pdf, type: 'poster' })).toBe(false);
    expect(isRequest({ ...pdf, title: 3 })).toBe(false);
    expect(isRequest({ ...pdf, printer: 3 })).toBe(false);
    expect(isRequest({ ...pdf, content: { kind: 'pdf', bytes: 'abc' } })).toBe(false);
    expect(
      isRequest({ ...html, content: { ...html.content, page: { widthMm: 0, heightMm: 38 } } }),
    ).toBe(false);
  });
});
