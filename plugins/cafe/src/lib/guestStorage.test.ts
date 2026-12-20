/** @vitest-environment jsdom */
import { installMemoryLocalStorage } from '../testing/memoryStorage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearSessionSecret,
  readGuestProfile,
  readSessionSecret,
  saveGuestProfile,
  saveSessionSecret,
} from './guestStorage';

describe('guestStorage', () => {
  beforeEach(installMemoryLocalStorage);
  afterEach(() => window.localStorage.clear());

  it('remembers the guest name and phone', () => {
    expect(readGuestProfile()).toEqual({ name: '', phone: '' });
    saveGuestProfile({ name: 'Asha', phone: '9876543210' });
    expect(readGuestProfile()).toEqual({ name: 'Asha', phone: '9876543210' });
  });

  it('keeps one session secret per table and can drop it', () => {
    saveSessionSecret('tok1', 's1');
    saveSessionSecret('tok2', 's2');
    expect(readSessionSecret('tok1')).toBe('s1');
    clearSessionSecret('tok1');
    expect(readSessionSecret('tok1')).toBeNull();
    expect(readSessionSecret('tok2')).toBe('s2');
  });

  it('survives corrupt stored data', () => {
    window.localStorage.setItem('stockkart.cafe.guest', '{not json');
    expect(readGuestProfile()).toEqual({ name: '', phone: '' });
  });
});
