/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PrintCreditNoteModal } from './PrintCreditNoteModal';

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

const getCustomerCreditNotePdf = vi.hoisted(() => vi.fn());
const sharePdf = vi.hoisted(() => vi.fn());

vi.mock('../api/credit-note.api', () => ({ creditNoteApi: { getCustomerCreditNotePdf } }));
vi.mock('../api/invoice-settings.api', () => ({
  invoiceSettingsApi: { get: vi.fn().mockResolvedValue({ defaultPrinterType: 'NORMAL' }) },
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
  render(
    <PrintCreditNoteModal
      isOpen
      onClose={onClose}
      source="customer"
      documentId="c1"
      creditNoteNo="CN-1"
    />,
  );
  return onClose;
}

describe('PrintCreditNoteModal share / print', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCustomerCreditNotePdf.mockResolvedValue(new Blob(['%PDF']));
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
    expect(sharePdf).toHaveBeenCalledWith(expect.any(Blob), 'credit-note-CN-1.pdf');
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
