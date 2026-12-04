import { describe, expect, it } from 'vitest';
import type { InventoryItem } from '@inventory-platform/product/types';
import { looksLikeBarcode, pickDirectAddMatch } from './scanDirectAdd';

const item = (id: string, barcode: string | undefined, name = 'Thing') =>
  ({ id, barcode, name } as unknown as InventoryItem);

describe('looksLikeBarcode', () => {
  it('accepts 8+ digits only', () => {
    expect(looksLikeBarcode('8901262010016')).toBe(true);
    expect(looksLikeBarcode(' 12345678 ')).toBe(true);
    expect(looksLikeBarcode('1234567')).toBe(false);
    expect(looksLikeBarcode('maggi')).toBe(false);
    expect(looksLikeBarcode('8901 262')).toBe(false);
    expect(looksLikeBarcode('')).toBe(false);
  });
});

describe('pickDirectAddMatch', () => {
  it('returns the single exact barcode match', () => {
    const amul = item('1', '8901262010016', 'Amul Butter');
    expect(pickDirectAddMatch('8901262010016', [amul])).toBe(amul);
    expect(pickDirectAddMatch(' 8901262010016 ', [amul], 1)).toBe(amul);
  });

  it('keeps the list for names, several matches, or a match on something other than the barcode', () => {
    const amul = item('1', '8901262010016', 'Amul Butter');
    const salt = item('2', '8901058000290', 'Tata Salt');
    expect(pickDirectAddMatch('amul', [amul])).toBeNull();
    expect(pickDirectAddMatch('8901262010016', [amul, salt])).toBeNull();
    expect(pickDirectAddMatch('8901262010016', [amul], 2)).toBeNull(); // more pages exist
    expect(pickDirectAddMatch('89012620', [item('3', '1111111189012620', 'HSN-ish')])).toBeNull();
    expect(pickDirectAddMatch('8901262010016', [item('4', undefined)])).toBeNull();
    expect(pickDirectAddMatch('8901262010016', [])).toBeNull();
  });
});
