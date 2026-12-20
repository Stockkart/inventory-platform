/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
});
import { BarcodesPage } from './BarcodesPage';

const api = vi.hoisted(() => ({ list: vi.fn(), generate: vi.fn() }));
vi.mock('../api/barcodes.api', () => ({ barcodesApi: api }));
vi.mock('../api/product.api', () => ({ productApi: { searchSuggestions: vi.fn() } }));
vi.mock('../ui/PrintBarcodeLabelsModal', () => ({ PrintBarcodeLabelsModal: () => null }));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function renderPage() {
  api.list.mockResolvedValue([
    {
      id: 'b1',
      code: 'SK0001',
      status: 'UNUSED',
      labelName: 'Paracetamol',
      labelCompany: 'Acme',
      batchId: 'Shelf A',
    },
  ]);
  const view = render(<BarcodesPage />);
  await screen.findByText('SK0001');
  return view;
}

describe('BarcodesPage', () => {
  it('labels pool cells with their column header', async () => {
    const { container } = await renderPage();
    const headers = Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent);
    const labels = Array.from(container.querySelectorAll('tbody td')).map((td) =>
      td.getAttribute('data-label'),
    );
    // The select and action columns have no header text, so their cells carry no label.
    expect(labels).toEqual([null, ...headers.slice(1, 5), null]);
    expect(container.querySelector('table')?.className).toMatch(/tableCardsEntry/);
  });

  it('sets no inline style on the controls it renders', async () => {
    const { container } = await renderPage();
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('shows the Generate button', async () => {
    await renderPage();
    expect(screen.getByRole('button', { name: /Generate/ })).toBeTruthy();
    await waitFor(() => expect(api.list).toHaveBeenCalled());
  });
});
