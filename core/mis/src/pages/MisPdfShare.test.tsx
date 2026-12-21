import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setEntryLayout } from '@inventory-platform/ui-kit';
import { CustomerMoneyMisPage } from './CustomerMoneyMisPage';
import { StockMisPage } from './StockMisPage';
import { VendorMoneyMisPage } from './VendorMoneyMisPage';

const pdf = { blob: new Blob(['x'], { type: 'application/pdf' }), filename: 'r.pdf' };

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  success: vi.fn(),
  api: {} as Record<string, () => Promise<unknown>>,
}));

vi.mock('@inventory-platform/session', () => ({
  useNotify: { error: vi.fn(), success: mocks.success },
}));
vi.mock('@inventory-platform/routing', async (orig) => ({
  ...(await orig<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));
vi.mock('../api/mis.api', () => ({
  misApi: new Proxy(mocks.api, { get: (t, k: string) => t[k] ?? (() => Promise.resolve(null)) }),
}));
vi.mock('../api/download', async (orig) => ({
  ...(await orig<typeof import('../api/download')>()),
  openOrDownloadPdf: mocks.open,
}));

const pages = [
  ['StockMisPage', StockMisPage, 'stockPdf'],
  ['VendorMoneyMisPage', VendorMoneyMisPage, 'vendorMoneyPdf'],
  ['CustomerMoneyMisPage', CustomerMoneyMisPage, 'customerMoneyPdf'],
] as const;

describe.each(pages)('%s PDF button', (_name, Page, pdfCall) => {
  const share = vi.fn<() => Promise<void>>();
  beforeEach(() => {
    mocks.api[pdfCall] = () => Promise.resolve(pdf);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
  });
  afterEach(() => {
    setEntryLayout(null);
    share.mockReset();
    mocks.open.mockReset();
    mocks.success.mockReset();
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'canShare');
  });

  async function clickPdf() {
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    const btn = await screen.findByRole('button', { name: /pdf/i });
    await waitFor(() => expect(btn).toBeEnabled());
    await act(async () => {
      fireEvent.click(btn);
    });
  }

  it('shares on the cards layout', async () => {
    setEntryLayout('cards');
    share.mockResolvedValue();
    await clickPdf();
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.success).toHaveBeenCalledWith('PDF ready');
  });

  it('opens on the grid layout', async () => {
    setEntryLayout('grid');
    await clickPdf();
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith(pdf.blob, pdf.filename));
    expect(mocks.success).toHaveBeenCalledWith('PDF ready');
    expect(share).not.toHaveBeenCalled();
  });

  it('shows no error when the share sheet is cancelled', async () => {
    setEntryLayout('cards');
    share.mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    await clickPdf();
    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Tap to share' })).toBeNull();
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('toasts nothing and offers Tap to share when the tap expired', async () => {
    setEntryLayout('cards');
    share.mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    await clickPdf();
    expect(await screen.findByRole('button', { name: 'Tap to share' })).toBeInTheDocument();
    expect(mocks.success).not.toHaveBeenCalled();
  });
});
