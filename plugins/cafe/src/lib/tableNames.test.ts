import { describe, expect, it } from 'vitest';
import { MAX_TABLES_AT_ONCE, nextTableNumber, tableRange, takenNames } from './tableNames';

describe('table names for Add tables', () => {
  it('finds the next number after the highest one with the prefix', () => {
    expect(nextTableNumber(['T1', 't12', 'T3', 'Garden', 'T 4'], 'T')).toBe(13);
    expect(nextTableNumber(['Garden'], 'T')).toBe(1);
    expect(nextTableNumber(['Table 2', 'Table 9'], 'Table')).toBe(10);
  });

  it('makes a range, joining a single letter directly and a word with a space', () => {
    expect(tableRange('T', 13, 15)).toEqual(['T13', 'T14', 'T15']);
    expect(tableRange('Table', 1, 2)).toEqual(['Table 1', 'Table 2']);
    expect(tableRange('', 1, 2)).toEqual(['1', '2']);
  });

  it('refuses a backwards, empty or too long range', () => {
    expect(tableRange('T', 5, 4)).toEqual([]);
    expect(tableRange('T', 0, 2)).toEqual([]);
    expect(tableRange('T', 1, MAX_TABLES_AT_ONCE + 1)).toEqual([]);
  });

  it('lists names in the range that are already taken', () => {
    expect(takenNames(['T1', 'T2', 'T3'], ['t2', 'Garden'])).toEqual(['T2']);
  });
});
