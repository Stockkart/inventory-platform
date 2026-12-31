import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanTransactionResponse } from '../model/types';
import { setEntryLayout } from '@inventory-platform/ui-kit';
import { PastPurchases } from './PastPurchases';

// This jsdom has no Web Storage; the api client reads localStorage on import.
vi.hoisted(() => {
  const memory = (): Storage => {
    const data = new Map<string, string>();
    return {
      get length() {
        return data.size;
      },
      clear: () => data.clear(),
      getItem: (k: string) => data.get(k) ?? null,
      key: (i: number) => [...data.keys()][i] ?? null,
      removeItem: (k: string) => void data.delete(k),
      setItem: (k: string, v: string) => void data.set(k, String(v)),
    };
  };
  Object.defineProperty(globalThis, 'localStorage', { value: memory(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: memory(), configurable: true });
});

const downloadReceipt = vi.fn();
vi.mock('../api/plans.api', () => ({
  plansApi: { downloadReceipt: (id: string) => downloadReceipt(id) },
}));
const saveFile = vi.fn();
vi.mock('../api/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/download')>()),
  triggerBlobDownload: (blob: Blob, name: string) => saveFile(blob, name),
}));

function purchase(overrides: Partial<PlanTransactionResponse> = {}): PlanTransactionResponse {
  return {
    id: 't1',
    shopId: 'shop-1',
    planId: 'plan-1',
    planName: 'Pro',
    amount: 4999,
    durationMonths: 12,
    paymentMethod: 'upi',
    createdAt: '2026-12-03T07:28:00Z',
    refundedAt: null,
    planCode: 'PRO',
    kind: 'PLAN',
    status: 'FULFILLED',
    items: null,
    subtotal: null,
    discountTotal: null,
    walletCredit: null,
    termStartsAt: null,
    termEndsAt: null,
    termEstimated: false,
    paymentOrderId: 'o1',
    refundedToPaymentMethod: null,
    walletCreditReturned: null,
    sortAt: '2026-12-03T07:28:00Z',
    receiptAvailable: true,
    receiptNumber: 'SKR/2026-27/000123',
    ...overrides,
  };
}

describe('PastPurchases receipts', () => {
  beforeEach(() => {
    downloadReceipt.mockReset();
    saveFile.mockClear();
  });

  it('a paid row offers its receipt, saved under the receipt number', async () => {
    const pdf = new Blob(['%PDF']);
    downloadReceipt.mockResolvedValue(pdf);
    render(<PastPurchases transactions={[purchase()]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Receipt' }));

    await waitFor(() =>
      expect(saveFile).toHaveBeenCalledWith(pdf, 'StockKart-receipt-SKR-2026-27-000123.pdf'),
    );
    expect(downloadReceipt).toHaveBeenCalledWith('o1');
  });

  it('a row without a paid order offers no receipt', () => {
    render(
      <PastPurchases
        transactions={[
          purchase({ kind: 'ASSIGNED', receiptAvailable: false, paymentOrderId: null }),
        ]}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Receipt' })).not.toBeInTheDocument();
  });

  it('an older API that sends no flag shows no button', () => {
    render(<PastPurchases transactions={[purchase({ receiptAvailable: undefined })]} />);

    expect(screen.queryByRole('button', { name: 'Receipt' })).not.toBeInTheDocument();
  });

  it('says so when the download fails, and the row stays', async () => {
    downloadReceipt.mockRejectedValue(new Error('boom'));
    render(<PastPurchases transactions={[purchase()]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Receipt' }));

    expect(
      await screen.findByText('Could not download the receipt. Try again.'),
    ).toBeInTheDocument();
    expect(saveFile).not.toHaveBeenCalled();
  });

  describe('on the cards layout', () => {
    const share = vi.fn<() => Promise<void>>();
    beforeEach(() => {
      setEntryLayout('cards');
      Object.defineProperty(navigator, 'share', { value: share, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      downloadReceipt.mockResolvedValue(new Blob(['%PDF']));
    });
    afterEach(() => {
      setEntryLayout(null);
      share.mockReset();
      Reflect.deleteProperty(navigator, 'share');
      Reflect.deleteProperty(navigator, 'canShare');
    });

    it('shares the receipt instead of saving it', async () => {
      share.mockResolvedValue();
      render(<PastPurchases transactions={[purchase()]} />);
      fireEvent.click(screen.getByRole('button', { name: 'Receipt' }));
      await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
      expect(saveFile).not.toHaveBeenCalled();
    });

    it('shows no error when the share sheet is cancelled', async () => {
      share.mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
      render(<PastPurchases transactions={[purchase()]} />);
      fireEvent.click(screen.getByRole('button', { name: 'Receipt' }));
      await waitFor(() => expect(share).toHaveBeenCalled());
      expect(screen.queryByText('Could not download the receipt. Try again.')).toBeNull();
      expect(saveFile).not.toHaveBeenCalled();
    });
  });
});

describe('PastPurchases extra staff', () => {
  it('shows the paid years of a line and its total from the API', () => {
    render(
      <PastPurchases
        transactions={[
          purchase({
            kind: 'ADD_ON_ONLY',
            items: [
              {
                type: 'ADDON',
                code: 'STAFF_A',
                name: 'Extra staff',
                quantity: 1,
                years: 2,
                unitPrice: 10,
                discount: 0,
                voucherCode: null,
                walletCredit: null,
                lineTotal: 20,
              },
            ],
          }),
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Add-ons: Extra staff/ }));
    expect(screen.getByText(/1 staff x 2 years/)).toBeInTheDocument();
    expect(screen.getByText('₹20.00')).toBeInTheDocument();
  });
});
