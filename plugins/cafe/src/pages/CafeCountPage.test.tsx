/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CafeCountPage } from './CafeCountPage';
import { cafeStockKeys } from '../queries/keys';
import type { CafeStockCount, CafeStockSheet } from '../types/stock';

const api = vi.hoisted(() => ({
  sheet: vi.fn(),
  saveCount: vi.fn(),
  counts: vi.fn(),
  report: vi.fn(),
}));

vi.mock('../api/cafe-stock.api', () => ({ cafeStockApi: api }));

const sheet: CafeStockSheet = {
  lines: [
    { productId: 'p-flour', name: 'Flour', baseUnit: 'GMS', systemStock: 5000 },
    { productId: 'p-milk', name: 'Milk', baseUnit: 'MLT', systemStock: 2000 },
    { productId: 'p-egg', name: 'Egg', baseUnit: 'PCS', systemStock: 30 },
  ],
};

const saved: CafeStockCount = {
  id: 'c2',
  userId: 'u1',
  countedAt: '2026-12-24T10:00:00Z',
  lines: [
    {
      productId: 'p-flour',
      productName: 'Flour',
      baseUnit: 'GMS',
      systemAtEntry: 5000,
      systemAtSave: 4800,
      counted: 4700,
      loss: 300,
      applied: -300,
    },
    {
      productId: 'p-egg',
      productName: 'Egg',
      baseUnit: 'PCS',
      systemAtEntry: 30,
      systemAtSave: 30,
      counted: 32,
      loss: -2,
      applied: 2,
    },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CafeCountPage />
    </QueryClientProvider>,
  );
  return client;
}

describe('CafeCountPage', () => {
  beforeEach(() => {
    api.sheet.mockResolvedValue(sheet);
    api.counts.mockResolvedValue([]);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('countSendsOnlyCountedLinesWithSystemAtEntry', async () => {
    api.saveCount.mockResolvedValue(saved);
    const client = renderPage();
    fireEvent.change(await screen.findByLabelText('Counted Flour (g)'), {
      target: { value: '4700' },
    });
    fireEvent.change(screen.getByLabelText('Counted Egg (pcs)'), { target: { value: '32' } });
    // Sales go on while counting: the sheet reloads with less flour, but the count keeps what was
    // shown when the flour was counted.
    act(() => {
      client.setQueryData(cafeStockKeys.sheet(), {
        lines: [{ ...sheet.lines[0], systemStock: 4800 }, sheet.lines[1], sheet.lines[2]],
      });
    });
    expect(await screen.findByText('4800 g')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save count' }));

    await waitFor(() =>
      expect(api.saveCount).toHaveBeenCalledWith({
        requestId: expect.stringMatching(/^[A-Za-z0-9_-]{8,64}$/),
        lines: [
          { productId: 'p-flour', systemAtEntry: 5000, counted: 4700 },
          { productId: 'p-egg', systemAtEntry: 30, counted: 32 },
        ],
      }),
    );
    expect(await screen.findByText('Loss 300 g')).toBeTruthy();
    expect(screen.getByText('Found extra 2 pcs')).toBeTruthy();
    expect(screen.getByText('-300 g')).toBeTruthy();
  });

  it('keeps the count requestId on retry', async () => {
    api.saveCount.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue(saved);
    renderPage();
    fireEvent.change(await screen.findByLabelText('Counted Milk (ml)'), {
      target: { value: '1900' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save count' }));
    expect(await screen.findByText('Network Error')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save count' }));
    await waitFor(() => expect(api.saveCount).toHaveBeenCalledTimes(2));
    expect(api.saveCount.mock.calls[1][0].requestId).toBe(api.saveCount.mock.calls[0][0].requestId);
  });

  it('shows the API refusal for a count', async () => {
    const message = 'Only the owner or a manager can count stock';
    api.sheet.mockRejectedValue(new Error(message));
    renderPage();
    expect(await screen.findByText(message)).toBeTruthy();
  });
});
