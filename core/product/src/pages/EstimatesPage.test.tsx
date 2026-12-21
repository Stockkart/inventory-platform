/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EstimatesPage } from './EstimatesPage';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
});
const estimates = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../api/estimates.api', () => ({ estimatesApi: estimates }));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));
vi.mock('../ui/EstimateListCard', () => ({
  EstimateListCard: ({ estimate }: { estimate: { estimateNo: string } }) => estimate.estimateNo,
}));
vi.mock('./ScanSellPage', () => ({ ScanSellPage: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('EstimatesPage list', () => {
  it('renders the filter bar, search and pagination with no layout props', async () => {
    estimates.list.mockResolvedValue({
      estimates: [{ purchaseId: 'e1', estimateNo: 'EST-1' }],
      total: 1,
      totalPages: 1,
    });
    render(
      <MemoryRouter>
        <EstimatesPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('EST-1')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Estimate filters' })).toBeTruthy();
    expect(screen.getByPlaceholderText(/Search by estimate no/)).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Estimate pages' })).toBeTruthy();
  });
});
