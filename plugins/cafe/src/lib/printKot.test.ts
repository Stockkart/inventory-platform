import { beforeEach, describe, expect, it, vi } from 'vitest';

const getKotPdf = vi.fn();
const openForPrinting = vi.fn();
const sharePdf = vi.fn();
const openPdfPreview = vi.fn();

vi.mock('@inventory-platform/product/print', () => ({
  sharePdf,
  openPdfPreview,
  canPrintOnDevice: () => false,
  printPdfOnDevice: vi.fn(),
}));

vi.mock('../api/cafe-kot.api', () => ({ cafeKotApi: { getKotPdf } }));

describe('printKot', () => {
  beforeEach(() => {
    vi.resetModules();
    getKotPdf.mockReset();
    openForPrinting.mockReset();
    sharePdf.mockReset();
    openPdfPreview.mockReset();
  });

  it('fetches the ticket document and hands it to the printer', async () => {
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    getKotPdf.mockResolvedValue(blob);
    const { printKot } = await import('./printKot');

    await printKot('k1', openForPrinting);

    expect(getKotPdf).toHaveBeenCalledWith('k1');
    expect(openForPrinting).toHaveBeenCalledWith(blob, 'kot_k1.pdf');
  });

  it('rejects when the document cannot be fetched, so the ticket shows Failed', async () => {
    getKotPdf.mockRejectedValue(new Error('offline'));
    const { printKot } = await import('./printKot');

    await expect(printKot('k1', openForPrinting)).rejects.toThrow('offline');
    expect(openForPrinting).not.toHaveBeenCalled();
  });

  it('shares by default, and a closed share sheet is not a failure', async () => {
    getKotPdf.mockResolvedValue(new Blob(['%PDF']));
    sharePdf.mockResolvedValue({ status: 'cancelled' });
    const { printKot } = await import('./printKot');

    await expect(printKot('k1')).resolves.toBeUndefined();
    expect(sharePdf).toHaveBeenCalledWith(expect.any(Blob), 'kot_k1.pdf');
  });

  it('opens the ticket in a tab when the share tap expired, and does not reject', async () => {
    const blob = new Blob(['%PDF']);
    getKotPdf.mockResolvedValue(blob);
    sharePdf.mockResolvedValue({ status: 'needs-tap', share: vi.fn() });
    const { printKot } = await import('./printKot');

    await expect(printKot('k1')).resolves.toBeUndefined();
    expect(openPdfPreview).toHaveBeenCalledWith(blob, 'kot_k1.pdf');
  });
});
