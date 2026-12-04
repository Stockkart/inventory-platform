// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { receiptFilename, triggerBlobDownload } from './download';

describe('receiptFilename', () => {
  it('names the file after the receipt number, slashes turned into dashes', () => {
    expect(receiptFilename('SKR/2026-27/000123')).toBe('StockKart-receipt-SKR-2026-27-000123.pdf');
  });

  it('falls back to a plain name while the order has no number yet', () => {
    expect(receiptFilename(null)).toBe('StockKart-receipt.pdf');
    expect(receiptFilename('')).toBe('StockKart-receipt.pdf');
  });
});

describe('triggerBlobDownload', () => {
  afterEach(() => vi.restoreAllMocks());

  it('clicks a temporary link carrying the file name and frees the object url', () => {
    const create = vi.fn(() => 'blob:receipt');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    triggerBlobDownload(new Blob(['%PDF']), 'StockKart-receipt.pdf');

    expect(click).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('blob:receipt');
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
