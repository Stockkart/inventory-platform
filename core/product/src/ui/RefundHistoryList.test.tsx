import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { RefundHistoryList } from './RefundHistoryList';

const getAll = vi.hoisted(() => vi.fn());
vi.mock('@inventory-platform/product/api', () => ({ refundsApi: { getAll } }));
vi.mock('@inventory-platform/session', () => ({
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));
vi.mock('./PrintCreditNoteModal', () => ({ PrintCreditNoteModal: () => null }));

afterEach(cleanup);

it('lists the extras of a returned dish under its name', async () => {
  getAll.mockResolvedValue({
    refunds: [
      {
        refundId: 'r1',
        purchaseId: 'p1',
        invoiceNo: 'INV-1',
        refundAmount: 315,
        totalItemsRefunded: 1,
        createdAt: '2026-12-24T10:00:00Z',
        refundedItems: [
          {
            name: 'Butter Chicken',
            extras: ['Extra butter', 'Extra egg'],
            quantity: 1,
            priceToRetail: 300,
            itemRefundAmount: 315,
          },
        ],
      },
    ],
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
  });
  render(<RefundHistoryList />);
  const extras = await screen.findByText('Extra butter, Extra egg');
  expect(extras.closest('td')?.textContent).toContain('Butter Chicken');
});
