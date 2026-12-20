/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
import { VendorInvoicesPage } from './VendorInvoicesPage';

const api = vi.hoisted(() => ({
  listVendorPurchaseInvoices: vi.fn(),
  getVendorPurchaseInvoice: vi.fn(),
  getByIds: vi.fn(),
}));
vi.mock('../api/inventory.api', () => ({ inventoryApi: api }));
vi.mock('../queries/hooks', () => ({
  useAmendVendorPurchaseInvoiceMutation: () => ({ isPending: false, variables: undefined }),
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));
vi.mock('../ui', () => ({
  HistoryListSummary: () => null,
  hasActiveHistoryFilters: () => false,
  isDateInRange: () => true,
  buildVendorInvoiceSearchQuery: () => '',
  paginateLocal: (rows: unknown[]) => ({ slice: rows, total: rows.length, totalPages: 1 }),
  matchesRegexField: () => true,
  VendorInvoiceExpandedBody: () => <div>expanded body</div>,
}));

const inv = {
  id: 'v1',
  invoiceNo: 'PI-1',
  vendorName: 'Acme',
  invoiceDate: '2026-12-01T10:00:00Z',
  lineCount: 3,
  invoiceTotal: 500,
};

async function renderList() {
  api.listVendorPurchaseInvoices.mockResolvedValue({
    invoices: [inv],
    page: { totalPages: 1, totalItems: 1 },
  });
  api.getVendorPurchaseInvoice.mockResolvedValue({ ...inv, lines: [] });
  api.getByIds.mockResolvedValue([]);
  const view = render(
    <MemoryRouter>
      <VendorInvoicesPage />
    </MemoryRouter>,
  );
  await screen.findByText('PI-1');
  return view;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('VendorInvoicesPage list table', () => {
  it('labels every cell with its column header', async () => {
    const { container } = await renderList();
    const labels = Array.from(container.querySelectorAll('tbody td')).map((td) =>
      td.getAttribute('data-label'),
    );
    const headers = Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent);
    expect(labels).toEqual(headers);
    expect(container.querySelector('table')?.className).toMatch(/tableCardsEntry/);
  });

  it('renders the expansion panel in a full-row cell marked for card layout', async () => {
    const { container } = await renderList();
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    await screen.findByText('expanded body');
    const cell = container.querySelector('td[colspan="6"]');
    expect(cell?.getAttribute('data-span')).toBe('full');
    expect(cell?.hasAttribute('data-label')).toBe(false);
    // Row cells keep no span marker.
    expect(container.querySelector('tbody tr td')?.hasAttribute('data-span')).toBe(false);
  });
});
