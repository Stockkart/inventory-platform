/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PrintInvoiceModal } from './PrintInvoiceModal';

// Some jsdom builds have no Web Storage; the api client reads localStorage on import.
vi.hoisted(() => {
  const data = new Map<string, string>();
  const memory = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: memory, configurable: true });
});

const getInvoicePdf = vi.hoisted(() => vi.fn());
const sharePdf = vi.hoisted(() => vi.fn());
const getSettings = vi.hoisted(() => vi.fn());

vi.mock('../api/cart.api', () => ({ cartApi: { getInvoicePdf } }));
vi.mock('../api/invoice-settings.api', () => ({
  invoiceSettingsApi: { get: getSettings },
}));
vi.mock('./useDotMatrixPrint', () => ({
  useDotMatrixPrint: () => ({
    status: 'idle',
    checking: false,
    isPrinting: false,
    printsThroughBridge: false,
    print: vi.fn(),
  }),
}));
vi.mock('../lib/printDocument', () => ({ sharePdf }));

function stubLayout(cards: boolean) {
  window.matchMedia = vi.fn(
    () =>
      ({
        matches: cards,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      } as unknown as MediaQueryList),
  );
}

function renderModal(onClose = vi.fn()) {
  render(<PrintInvoiceModal isOpen onClose={onClose} purchaseId="p1" invoiceNo="INV-1" />);
  return onClose;
}

describe('PrintInvoiceModal share / print', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getInvoicePdf.mockResolvedValue(new Blob(['%PDF']));
    getSettings.mockResolvedValue({ defaultPrinterType: 'NORMAL' });
    localStorage.removeItem('sk_skip_print_options');
  });
  afterEach(cleanup);

  it('keeps "Generate PDF" on the grid layout', async () => {
    stubLayout(false);
    renderModal();
    expect(await screen.findByRole('button', { name: 'Generate PDF' })).toBeTruthy();
  });

  it('says "Share / Print PDF" on the cards layout', async () => {
    stubLayout(true);
    renderModal();
    expect(await screen.findByRole('button', { name: 'Share / Print PDF' })).toBeTruthy();
  });

  it('closes after a share or a cancelled share', async () => {
    stubLayout(true);
    sharePdf.mockResolvedValue({ status: 'cancelled' });
    const onClose = renderModal();
    fireEvent.click(await screen.findByRole('button', { name: 'Share / Print PDF' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sharePdf).toHaveBeenCalledWith(expect.any(Blob), 'invoice-INV-1.pdf');
  });

  it('keeps the modal open with "Tap to share" when the tap expired, then shares once', async () => {
    stubLayout(true);
    const share = vi.fn().mockResolvedValue({ status: 'shared' });
    sharePdf.mockResolvedValue({ status: 'needs-tap', share });
    const onClose = renderModal();
    fireEvent.click(await screen.findByRole('button', { name: 'Share / Print PDF' }));

    const tap = await screen.findByRole('button', { name: 'Tap to share' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(tap);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(share).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Tap to share' })).toBeNull();
  });
});

describe('PrintInvoiceModal with "skip print options"', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubLayout(false);
    getInvoicePdf.mockResolvedValue(new Blob(['%PDF']));
    sharePdf.mockResolvedValue({ status: 'shared' });
    localStorage.setItem('sk_skip_print_options', '1');
  });
  afterEach(() => {
    cleanup();
    localStorage.removeItem('sk_skip_print_options');
  });

  it('prints the shop default once without showing the box', async () => {
    getSettings.mockResolvedValue({ defaultPrinterType: 'THERMAL_3INCH' });
    const onClose = renderModal();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(getInvoicePdf).toHaveBeenCalledTimes(1);
    expect(getInvoicePdf).toHaveBeenCalledWith('p1', 'THERMAL_3INCH');
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('shows the box for dot matrix and prints nothing by itself', async () => {
    getSettings.mockResolvedValue({ defaultPrinterType: 'DOT_MATRIX' });
    renderModal();
    expect(await screen.findByRole('radiogroup')).toBeTruthy();
    expect(getInvoicePdf).not.toHaveBeenCalled();
  });

  it('shows the box again when printing fails', async () => {
    getSettings.mockResolvedValue({ defaultPrinterType: 'NORMAL' });
    getInvoicePdf.mockRejectedValue(new Error('offline'));
    renderModal();
    expect(await screen.findByRole('radiogroup')).toBeTruthy();
    expect(getInvoicePdf).toHaveBeenCalledTimes(1);
  });
});
