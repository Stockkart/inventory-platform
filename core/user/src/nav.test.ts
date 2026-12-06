import { describe, expect, it } from 'vitest';
import { userMarketingNav } from './nav';

describe('Marketing nav', () => {
  it('needs the MARKETING plan feature', () => {
    expect(userMarketingNav.requiresFeature).toBe('MARKETING');
  });
});
