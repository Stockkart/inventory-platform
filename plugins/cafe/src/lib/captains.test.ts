import { describe, expect, it } from 'vitest';
import { CAPTAIN_MAX, captainKindText, captainLineText, captainList } from './captains';

const choices = {
  people: [
    { name: 'Asha', kind: 'EMPLOYEE' as const },
    { name: 'Owner Sir', kind: 'LOGIN' as const },
    { name: 'Ravi', kind: 'EMPLOYEE' as const },
  ],
  recent: ['ravi', 'Bhola', 'RAVI'],
};

describe('captainList (cafe-dine-in-ux I6)', () => {
  it('puts recent names first, once each, then everyone else by name', () => {
    expect(captainList(choices, '')).toEqual({
      recent: [
        { name: 'Ravi', kind: 'EMPLOYEE' },
        { name: 'Bhola', kind: null },
      ],
      everyone: [
        { name: 'Asha', kind: 'EMPLOYEE' },
        { name: 'Owner Sir', kind: 'LOGIN' },
      ],
      typed: null,
    });
  });

  it('matches anywhere in the name, whatever the case', () => {
    const list = captainList(choices, ' SH ');
    expect(list.recent).toEqual([]);
    expect(list.everyone.map((e) => e.name)).toEqual(['Asha']);
    expect(list.typed).toBe('SH');
  });

  it('offers a typed name only when it is new and not too long', () => {
    expect(captainList(choices, 'asha').typed).toBeNull();
    expect(captainList(choices, 'bhola').typed).toBeNull();
    expect(captainList(choices, 'Kiran').typed).toBe('Kiran');
    expect(captainList(choices, 'x'.repeat(CAPTAIN_MAX + 1)).typed).toBeNull();
    expect(captainList(undefined, 'Kiran')).toEqual({ recent: [], everyone: [], typed: 'Kiran' });
  });

  it('words the kind and the card line', () => {
    expect(captainKindText('EMPLOYEE')).toBe('Employee');
    expect(captainKindText('LOGIN')).toBe('Login');
    expect(captainKindText(null)).toBe('');
    expect(captainLineText(' Ravi ')).toBe('Captain: Ravi');
    expect(captainLineText(null)).toBe('Pick captain');
    expect(captainLineText('  ')).toBe('Pick captain');
  });
});
