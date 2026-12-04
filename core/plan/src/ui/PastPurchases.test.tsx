import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanTransactionResponse } from '../model/types';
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
});
