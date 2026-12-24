/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CafeStockReportPanel } from './CafeStockReportPanel';
import type { CafeStockCount, CafeStockReport } from '../types/stock';

const api = vi.hoisted(() => ({ report: vi.fn() }));
vi.mock('../api/cafe-stock.api', () => ({ cafeStockApi: api }));

const count = (id: string, countedAt: string): CafeStockCount => ({
  id,
  userId: 'u1',
  countedAt,
  lines: [],
});
// Newest first, as the API lists them.
const counts = [
  count('c3', '2026-12-24T10:00:00Z'),
  count('c2', '2026-12-17T10:00:00Z'),
  count('c1', '2026-12-10T10:00:00Z'),
];

const report: CafeStockReport = {
  fromCountId: 'c1',
  toCountId: 'c3',
  from: '2026-12-10T10:00:00Z',
  to: '2026-12-24T10:00:00Z',
  lines: [
    {
      productId: 'p-flour',
      name: 'Flour',
      baseUnit: 'GMS',
      openingCounted: 5000,
      closingCounted: 4700,
      received: 10000,
      recipeEstimate: 9800,
      thrownAway: 250,
      loss: 300,
    },
  ],
};

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CafeStockReportPanel counts={counts} />
    </QueryClientProvider>,
  );
}

describe('CafeStockReportPanel', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('reportShowsApiNumbers', async () => {
    api.report.mockResolvedValue(report);
    renderPanel();
    fireEvent.click(screen.getByLabelText('From count'));
    fireEvent.click(screen.getByRole('option', { name: /10 Dec 2026/ }));

    await waitFor(() => expect(api.report).toHaveBeenLastCalledWith('c1', 'c3'));
    const row = within(await screen.findByRole('row', { name: /Flour/ }));
    expect(row.getByText('10000 g')).toBeTruthy();
    expect(row.getByText('9800 g')).toBeTruthy();
    expect(row.getByText('250 g')).toBeTruthy();
    expect(row.getByText('Loss 300 g')).toBeTruthy();
  });

  it('compares the two latest counts by default', async () => {
    api.report.mockResolvedValue({ ...report, fromCountId: 'c2', lines: [] });
    renderPanel();
    await waitFor(() => expect(api.report).toHaveBeenCalledWith('c2', 'c3'));
  });

  it('shows the API refusal for a report', async () => {
    api.report.mockRejectedValue(
      new Error('Choose an earlier count first and a later count second'),
    );
    renderPanel();
    expect(
      await screen.findByText('Choose an earlier count first and a later count second'),
    ).toBeTruthy();
  });
});
