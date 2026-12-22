import { describe, expect, it } from 'vitest';
import { tableOrderUrl } from './tableQrUrl';

describe('tableOrderUrl', () => {
  it('joins the origin and the token', () => {
    expect(tableOrderUrl('https://app.stockkart.co.in', 'abc_DEF-123')).toBe(
      'https://app.stockkart.co.in/t/abc_DEF-123',
    );
  });

  it('drops trailing slashes from the origin and encodes the token', () => {
    expect(tableOrderUrl('https://x.in//', 'a b')).toBe('https://x.in/t/a%20b');
  });
});
