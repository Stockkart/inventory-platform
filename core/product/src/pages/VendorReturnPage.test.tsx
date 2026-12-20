/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
});
import { VendorReturnPage } from './VendorReturnPage';

const layout = vi.hoisted(() => ({ value: 'grid' as 'grid' | 'cards' }));
vi.mock('@inventory-platform/ui-kit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inventory-platform/ui-kit')>();
  return {
    ...actual,
    useEntryLayout: () => layout.value,
    StickyActionBar: ({ children }: { children: ReactNode }) => (
      <actual.Box data-testid="return-sticky-bar">{children}</actual.Box>
    ),
  };
});
const api = vi.hoisted(() => ({
  listVendorPurchaseInvoices: vi.fn(),
  getVendorPurchaseInvoice: vi.fn(),
  getByIds: vi.fn(),
  createVendorPurchaseReturn: vi.fn(),
}));
vi.mock('@inventory-platform/product/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/product/api')>()),
  inventoryApi: api,
}));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
  useCapabilityFeatureGuard: () => ({ enabled: true, loading: false }),
}));
// Only the helpers the page reads; the real ui barrel pulls in the whole api layer.
vi.mock('../ui', () => ({
  PaymentMethodSplit: () => <div>payment split</div>,
  PrintCreditNoteModal: () => null,
  VendorReturnHistoryList: () => null,
  emptyPaymentSplit: () => ({ cashAmount: 0, onlineAmount: 0, creditAmount: 0 }),
  isCreditMethod: () => false,
  roundMoney: (n: number) => Math.round(n * 100) / 100,
  validatePaymentSplit: () => ({ ok: true }),
}));

const inv = {
  id: 'v1',
  invoiceNo: 'PI-1',
  vendorName: 'Acme',
  invoiceDate: '2026-12-01T10:00:00Z',
  lineCount: 1,
  invoiceTotal: 500,
};
const detail = {
  ...inv,
  lines: [{ lineIndex: 0, inventoryId: 'i1', name: 'Paracetamol', count: 10, costPrice: 40 }],
};
const stock = {
  id: 'i1',
  name: 'Paracetamol',
  maximumRetailPrice: 60,
  costPrice: 40,
  currentCount: 10,
  cgst: 2.5,
  sgst: 2.5,
};

async function openInvoice() {
  api.listVendorPurchaseInvoices.mockResolvedValue({
    invoices: [inv],
    page: { totalPages: 1, totalItems: 1 },
  });
  api.getVendorPurchaseInvoice.mockResolvedValue(detail);
  api.getByIds.mockResolvedValue([stock]);
  const view = render(
    <MemoryRouter>
      <VendorReturnPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Select invoice PI-1' }));
  await screen.findByText('Paracetamol');
  return view;
}

beforeEach(() => {
  layout.value = 'grid';
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('VendorReturnPage return table', () => {
  it('labels every cell with its column header', async () => {
    const { container } = await openInvoice();
    const labels = Array.from(container.querySelectorAll('tbody td')).map((td) =>
      td.getAttribute('data-label'),
    );
    const headers = Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent);
    expect(labels).toEqual(headers);
    expect(container.querySelector('table')?.className).toMatch(/tableCardsEntry/);
  });

  it('keeps the quantity stepper and the debit estimate', async () => {
    await openInvoice();
    const inc = await screen.findByLabelText('Increase return qty for Paracetamol');
    fireEvent.click(inc);
    fireEvent.click(inc);
    // 2 x cost 40 = 80 taxable + 5% GST.
    expect((await screen.findAllByText(/₹\s?84\.00/)).length).toBeGreaterThan(0);
  });

  it('keeps the submit in the page on grid, in the sticky bar on cards', async () => {
    await openInvoice();
    expect(screen.queryByTestId('return-sticky-bar')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Record return to supplier' })).toHaveLength(1);
    cleanup();

    layout.value = 'cards';
    await openInvoice();
    const bar = await waitFor(() => screen.getByTestId('return-sticky-bar'));
    expect(bar.querySelector('button')?.textContent).toBe('Record return to supplier');
    expect(screen.getAllByRole('button', { name: 'Record return to supplier' })).toHaveLength(1);
  });
});
