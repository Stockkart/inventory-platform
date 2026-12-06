import { describe, expect, it } from 'vitest';
import { hsnInput } from './hsnInput';

describe('hsnInput', () => {
  it('keeps only digits, at most eight', () => {
    expect(hsnInput('3004.90.99')).toBe('30049099');
    expect(hsnInput(' 3304 9990 ')).toBe('33049990');
    expect(hsnInput('HSN 3004')).toBe('3004');
    expect(hsnInput('300490991')).toBe('30049099');
    expect(hsnInput('')).toBe('');
  });
});
