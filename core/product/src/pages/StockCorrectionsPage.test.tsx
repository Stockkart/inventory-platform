/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StockCorrectionsPage } from './StockCorrectionsPage';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
});

const layout = vi.hoisted(() => ({ value: 'grid' as 'grid' | 'cards' }));
vi.mock('@inventory-platform/ui-kit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inventory-platform/ui-kit')>();
  return {
    ...actual,
    useEntryLayout: () => layout.value,
    StickyActionBar: ({ children }: { children: ReactNode }) => (
      <actual.Box data-testid="send-sticky-bar">{children}</actual.Box>
    ),
  };
});
const api = vi.hoisted(() => ({
  search: vi.fn(),
  listVendorPurchaseInvoices: vi.fn(),
  getVendorPurchaseInvoice: vi.fn(),
  getByIds: vi.fn(),
  listInventoryCorrections: vi.fn(),
  createInventoryCorrection: vi.fn(),
}));
vi.mock('../api/inventory.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/inventory.api')>()),
  inventoryApi: api,
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));

const lot = {
  id: 'i1',
  name: 'Paracetamol',
  currentCount: 10,
  receivedCount: 12,
  costPrice: 40,
  sellingPrice: 60,
  vendorPurchaseInvoiceId: 'v1',
};
const pendingCorrection = {
  id: 'c1',
  status: 'PENDING',
  createdAt: '2026-12-01T10:00:00Z',
  lines: [
    {
      lineId: 'l1',
      inventoryId: 'i1',
      productName: 'Paracetamol',
      previousCurrentCount: 10,
      requestedCurrentCount: 8,
      status: 'PENDING',
    },
  ],
};

// Direct rows and cells only, so an expansion row's nested table never leaks into the comparison.
const headerTexts = (table: HTMLTableElement) =>
  Array.from(table.tHead?.rows[0].cells ?? []).map((th) => th.textContent?.trim() || null);
const cellLabels = (table: HTMLTableElement) =>
  Array.from(table.tBodies[0].rows[0].cells).map((td) => td.getAttribute('data-label'));

beforeEach(() => {
  layout.value = 'grid';
  api.search.mockResolvedValue({ data: [lot] });
  api.getVendorPurchaseInvoice.mockResolvedValue({ id: 'v1', invoiceNo: 'PI-1', lines: [] });
  api.listInventoryCorrections.mockImplementation((_p: number, _s: number, status?: string) =>
    Promise.resolve({ corrections: status === 'PENDING' ? [pendingCorrection] : [] }),
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function addLotToCountList() {
  const view = render(<StockCorrectionsPage />);
  fireEvent.click(screen.getByRole('button', { name: /^Search/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Add' }));
  await screen.findByPlaceholderText('counted');
  return view;
}

describe('StockCorrectionsPage touch tables', () => {
  it('labels every count-list cell with its column header and keeps the counted qty input', async () => {
    const { container } = await addLotToCountList();
    const input = screen.getByPlaceholderText('counted');
    const table = input.closest('table') as HTMLTableElement;
    expect(table.className).toMatch(/tableCardsEntry/);
    // The trailing remove column has no header text, so its cell carries no label.
    expect(cellLabels(table)).toEqual(headerTexts(table));
    expect(container.querySelector('input[placeholder="counted"]')).toBe(input);
  });

  it('puts product results and pending lines in entry cards with matching labels', async () => {
    await addLotToCountList();
    const tables = Array.from(document.querySelectorAll('table'));
    // product results, count list, pending approvals
    expect(tables).toHaveLength(3);
    for (const t of tables) {
      expect(t.className).toMatch(/tableCardsEntry/);
      expect(cellLabels(t)).toEqual(headerTexts(t));
    }
  });

  it('keeps Send to pending in the page on grid and in the sticky bar on cards', async () => {
    await addLotToCountList();
    expect(screen.queryByTestId('send-sticky-bar')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Send to pending' })).toHaveLength(1);
    cleanup();

    layout.value = 'cards';
    await addLotToCountList();
    const bar = screen.getByTestId('send-sticky-bar');
    expect(bar.querySelector('button')?.textContent).toBe('Send to pending');
    expect(screen.getAllByRole('button', { name: 'Send to pending' })).toHaveLength(1);
  });

  it('cards the invoice table but leaves the nested lots table a plain grid', async () => {
    api.listVendorPurchaseInvoices.mockResolvedValue({
      invoices: [
        { id: 'v1', invoiceNo: 'PI-1', vendorName: 'Acme', lineCount: 1, invoiceTotal: 500 },
      ],
    });
    api.getByIds.mockResolvedValue([lot]);
    api.getVendorPurchaseInvoice.mockResolvedValue({
      id: 'v1',
      invoiceNo: 'PI-1',
      lines: [{ lineIndex: 0, inventoryId: 'i1' }],
    });
    render(<StockCorrectionsPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'By invoice' }));
    fireEvent.click(screen.getByRole('button', { name: /^Search/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Lines' }));
    await waitFor(() => expect(document.querySelectorAll('table table').length).toBe(1));
    const nested = document.querySelector('table table') as HTMLTableElement;
    expect(nested.className).not.toMatch(/tableCardsEntry/);
    const outer = nested.parentElement?.closest('table') as HTMLTableElement;
    expect(outer.className).toMatch(/tableCardsEntry/);
    expect(cellLabels(outer)).toEqual(headerTexts(outer));
    expect(nested.querySelectorAll('[data-label]')).toHaveLength(0);
  });

  it('cards the history table', async () => {
    api.listInventoryCorrections.mockImplementation((_p: number, _s: number, status?: string) =>
      Promise.resolve({
        corrections: status === 'PENDING' ? [] : [{ ...pendingCorrection, status: 'APPROVED' }],
      }),
    );
    api.getByIds.mockResolvedValue([lot]);
    render(<StockCorrectionsPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'History' }));
    const table = (await screen.findByText('Net impact')).closest('table') as HTMLTableElement;
    expect(table.className).toMatch(/tableCardsEntry/);
    expect(cellLabels(table)).toEqual(headerTexts(table));
  });
});
