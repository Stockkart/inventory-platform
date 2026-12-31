import { describe, expect, it } from 'vitest';
import { CAPTAIN_MAX, captainInitials, captainLineText, captainList } from './captains';

const choices = {
  people: [
    { name: 'Asha', kind: 'EMPLOYEE' as const },
    { name: 'Owner Sir', kind: 'LOGIN' as const },
    { name: 'Ravi', kind: 'EMPLOYEE' as const },
  ],
  recent: ['ravi', 'Bhola', 'RAVI'],
};

describe('captainList (cafe-dine-in-ux I6)', () => {
  it('gives recent names once each as chips, then every employee by name; logins only via recent', () => {
    expect(captainList(choices, '')).toEqual({
      recent: [
        { name: 'Ravi', kind: 'EMPLOYEE' },
        { name: 'Bhola', kind: null },
      ],
      staff: [
        { name: 'Asha', kind: 'EMPLOYEE' },
        { name: 'Ravi', kind: 'EMPLOYEE' },
      ],
      typed: null,
    });
  });

  it('keeps a login that was picked before among the chips', () => {
    const list = captainList({ ...choices, recent: ['Owner Sir'] }, '');
    expect(list.recent).toEqual([{ name: 'Owner Sir', kind: 'LOGIN' }]);
    expect(list.staff.map((e) => e.name)).toEqual(['Asha', 'Ravi']);
  });

  it('while searching, lists every match once, recent first, and hides the chips', () => {
    const list = captainList(choices, ' A ');
    expect(list.recent).toEqual([]);
    expect(list.staff.map((e) => e.name)).toEqual(['Ravi', 'Bhola', 'Asha']);
    expect(list.typed).toBe('A');
    expect(captainList(choices, 'owner').staff).toEqual([]);
  });

  it('offers a typed name only when it is new and not too long', () => {
    expect(captainList(choices, 'asha').typed).toBeNull();
    expect(captainList(choices, 'bhola').typed).toBeNull();
    expect(captainList(choices, 'Kiran').typed).toBe('Kiran');
    expect(captainList(choices, 'x'.repeat(CAPTAIN_MAX + 1)).typed).toBeNull();
    expect(captainList(undefined, 'Kiran')).toEqual({ recent: [], staff: [], typed: 'Kiran' });
  });

  it('makes initials and the card line', () => {
    expect(captainInitials('Ravi Kumar')).toBe('RK');
    expect(captainInitials(' bhola ')).toBe('BH');
    expect(captainInitials('Asha Devi Rao')).toBe('AR');
    expect(captainInitials('')).toBe('?');
    expect(captainLineText(' Ravi ')).toBe('Captain: Ravi');
    expect(captainLineText(null)).toBe('Pick captain');
    expect(captainLineText('  ')).toBe('Pick captain');
  });
});
