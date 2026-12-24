/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

/** The sheet reloads mid-count: less flour and milk in the system now. */
function reloadSheet(client: QueryClient) {
  act(() => {
    client.setQueryData(cafeStockKeys.sheet(), {
      lines: [
        { ...sheet.lines[0], systemStock: 4800 },
        { ...sheet.lines[1], systemStock: 1900 },
        sheet.lines[2],
      ],
    });
  });
}

const refusal = (message: string) =>
  Object.assign(new Error(message), { status: 409, code: 'IDEMPOTENCY_KEY_REUSED' });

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
    reloadSheet(client);
    expect(await screen.findByText('1900 ml')).toBeTruthy();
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

  it('a counted line shows the system stock that is sent, not the reloaded one', async () => {
    const client = renderPage();
    fireEvent.change(await screen.findByLabelText('Counted Flour (g)'), {
      target: { value: '4700' },
    });
    reloadSheet(client);
    // Milk is not counted, so it follows the reload; Flour keeps what was read when counted.
    expect(await screen.findByText('1900 ml')).toBeTruthy();
    const flour = within(screen.getByRole('row', { name: /Flour/ }));
    expect(flour.getByText('5000 g')).toBeTruthy();
    expect(flour.queryByText('4800 g')).toBeNull();
  });

  it('after a refusal the next save goes out with a new key and the typed lines', async () => {
    const message = 'This count was already sent with other numbers. Check them and save again.';
    api.saveCount.mockRejectedValueOnce(refusal(message)).mockResolvedValue(saved);
    renderPage();
    fireEvent.change(await screen.findByLabelText('Counted Flour (g)'), {
      target: { value: '4700' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save count' }));
    expect(await screen.findByText(message)).toBeTruthy();
    expect((screen.getByLabelText('Counted Flour (g)') as HTMLInputElement).value).toBe('4700');

    fireEvent.click(screen.getByRole('button', { name: 'Save count' }));
    await waitFor(() => expect(api.saveCount).toHaveBeenCalledTimes(2));
    const [first, second] = api.saveCount.mock.calls.map((c) => c[0]);
    expect(second.requestId).not.toBe(first.requestId);
    expect(second.lines).toEqual(first.lines);
  });

  it('an unreadable count is flagged, kept on screen and blocks the save', async () => {
    renderPage();
    const flour = await screen.findByLabelText('Counted Flour (g)');
    fireEvent.change(flour, { target: { value: '4,700' } });
    expect(screen.getByText('Enter a whole number')).toBeTruthy();
    expect((flour as HTMLInputElement).value).toBe('4,700');
    expect((screen.getByRole('button', { name: 'Save count' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('sends a counted 0 and leaves a blank line out', async () => {
    api.saveCount.mockResolvedValue(saved);
    renderPage();
    fireEvent.change(await screen.findByLabelText('Counted Egg (pcs)'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Counted Milk (ml)'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Counted Milk (ml)'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save count' }));
    await waitFor(() =>
      expect(api.saveCount.mock.calls[0][0].lines).toEqual([
        { productId: 'p-egg', systemAtEntry: 30, counted: 0 },
      ]),
    );
  });

  it('reloads the sheet every 15 s; untyped lines follow it, typed lines keep their entry', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderPage();
      fireEvent.change(await screen.findByLabelText('Counted Flour (g)'), {
        target: { value: '4700' },
      });
      api.sheet.mockResolvedValue({
        lines: [
          { ...sheet.lines[0], systemStock: 4800 },
          { ...sheet.lines[1], systemStock: 1900 },
          sheet.lines[2],
        ],
      });
      await act(() => vi.advanceTimersByTimeAsync(15_000));

      expect(api.sheet).toHaveBeenCalledTimes(2);
      expect(await screen.findByText('1900 ml')).toBeTruthy();
      expect(within(screen.getByRole('row', { name: /Flour/ })).getByText('5000 g')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a failed reload keeps the sheet and the typed counts, and warns', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderPage();
      fireEvent.change(await screen.findByLabelText('Counted Flour (g)'), {
        target: { value: '4700' },
      });
      api.sheet.mockRejectedValue(new Error('Network Error'));
      await act(() => vi.advanceTimersByTimeAsync(15_000));

      expect(await screen.findByText(/Stock may be out of date.*Network Error/)).toBeTruthy();
      expect((screen.getByLabelText('Counted Flour (g)') as HTMLInputElement).value).toBe('4700');
    } finally {
      vi.useRealTimers();
    }
  });

  it('a first load that fails shows only the error, no sheet', async () => {
    api.sheet.mockRejectedValue(new Error('Network Error'));
    renderPage();
    expect(await screen.findByText('Network Error')).toBeTruthy();
    expect(screen.queryByRole('table', { name: 'Count sheet' })).toBeNull();
  });

  it('says when and how to count', async () => {
    renderPage();
    expect(
      await screen.findByText(
        'Best done when the kitchen is quiet. Type each amount right after weighing.',
      ),
    ).toBeTruthy();
  });
});
