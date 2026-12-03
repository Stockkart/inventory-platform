import { describe, expect, it } from 'vitest';
import { loginReturnPath } from './loginReturnPath';

describe('loginReturnPath', () => {
  it('keeps the query string so a page with an id in its URL reopens after sign-in', () => {
    expect(
      loginReturnPath({ pathname: '/dashboard/plan-payment/result', search: '?orderId=o1' }),
    ).toBe('/dashboard/plan-payment/result?orderId=o1');
  });

  it('is the path alone when there is no query', () => {
    expect(loginReturnPath({ pathname: '/dashboard', search: '' })).toBe('/dashboard');
  });
});
