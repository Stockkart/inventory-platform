import { describe, expect, it } from 'vitest';
import { buildTableQrSheetHtml } from './printTableQrs';
import type { CafeTable } from '../types/tables';

const table = (name: string, qrToken: string): CafeTable => ({
  id: name,
  name,
  active: true,
  sortOrder: 0,
  qrToken,
  orderUrl: `https://app.example.in/t/${qrToken}`,
  createdAt: '',
  updatedAt: '',
});

describe('buildTableQrSheetHtml', () => {
  it('prints a card per table, escapes names and carries the maker credit', () => {
    const html = buildTableQrSheetHtml(
      [table('<b>T1</b>', 'tok1'), table('Garden', 'tok2')],
      'Brew & Co',
    );
    expect(html).toContain('&lt;b&gt;T1&lt;/b&gt;');
    expect(html).not.toContain('<b>T1</b>');
    expect(html).toContain('Brew &amp; Co');
    expect(html.match(/<section class="card">/g)).toHaveLength(2);
    expect(html).toContain('stockkart.co.in | for all kind of shops | call: 9828606899');
    expect(html).toContain('<svg');
  });

  it('encodes the server order link, not the browser address', () => {
    const html = buildTableQrSheetHtml([table('T1', 'tok1')], null);
    expect(html).not.toContain('localhost');
    expect(html.match(/<svg/g)).toHaveLength(1);
    expect(html).toContain('<svg');
  });
});
