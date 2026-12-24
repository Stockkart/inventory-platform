/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CafeThrowAwayPage } from './CafeThrowAwayPage';
import type { CafeWaste } from '../types/stock';

const api = vi.hoisted(() => ({ throwAway: vi.fn() }));
const suggest = vi.hoisted(() => vi.fn());

vi.mock('../api/cafe-stock.api', () => ({ cafeStockApi: api }));
vi.mock('../api/cafe-recipes.api', () => ({ cafeRecipesApi: {} }));
vi.mock('@inventory-platform/product', () => ({ productApi: { suggest } }));

const stored: CafeWaste = {
  id: 'w1',
  productId: 'p-potato',
  productName: 'Potato',
  baseUnit: 'GMS',
  quantity: 1000,
  deducted: 600,
  shortfall: 400,
  reason: 'ROTTEN',
  userId: 'u1',
  createdAt: '2026-12-24T10:00:00Z',
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CafeThrowAwayPage />
    </QueryClientProvider>,
  );
}

async function fillForm(quantity = '1000') {
  fireEvent.change(screen.getByLabelText('Find ingredient'), { target: { value: 'pot' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Choose Potato (g)' }));
  fireEvent.change(screen.getByLabelText('Quantity (g)'), { target: { value: quantity } });
  fireEvent.click(screen.getByLabelText('Reason'));
  fireEvent.click(screen.getByRole('option', { name: 'Rotten' }));
}

describe('CafeThrowAwayPage', () => {
  beforeEach(() => {
    suggest.mockResolvedValue([{ id: 'p-potato', name: 'Potato', baseUnit: 'GMS' }]);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('sends the ingredient, whole quantity and reason, and shows what the API took off', async () => {
    api.throwAway.mockResolvedValue(stored);
    renderPage();
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Throw away' }));

    await waitFor(() =>
      expect(api.throwAway).toHaveBeenCalledWith({
        requestId: expect.stringMatching(/^[A-Za-z0-9_-]{8,64}$/),
        productId: 'p-potato',
        quantity: 1000,
        reason: 'ROTTEN',
        note: '',
      }),
    );
    expect(await screen.findByText(/600 g taken off stock/)).toBeTruthy();
    expect(screen.getByText(/400 g more than the system stock/)).toBeTruthy();
  });

  it('throwAwaySendsTheSameRequestIdOnRetry', async () => {
    api.throwAway.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue(stored);
    renderPage();
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Throw away' }));
    expect(await screen.findByText('Network Error')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Throw away' }));
    await waitFor(() => expect(api.throwAway).toHaveBeenCalledTimes(2));
    const [first, second] = api.throwAway.mock.calls.map((c) => c[0].requestId);
    expect(second).toBe(first);

    // After a stored entry the next one is a new entry with a new id.
    await screen.findByText(/600 g taken off stock/);
    await fillForm('200');
    fireEvent.click(screen.getByRole('button', { name: 'Throw away' }));
    await waitFor(() => expect(api.throwAway).toHaveBeenCalledTimes(3));
    expect(api.throwAway.mock.calls[2][0].requestId).not.toBe(first);
  });

  it('apiRefusalMessageIsShown', async () => {
    const message = 'This ingredient was not found in this shop. Reload and pick it again.';
    api.throwAway.mockRejectedValue(new Error(message));
    renderPage();
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Throw away' }));
    expect(await screen.findByText(message)).toBeTruthy();
  });

  it('after a refusal the next submit goes out with a new key and keeps the form', async () => {
    const message = 'This entry was already sent with other numbers. Check them and send again.';
    api.throwAway
      .mockRejectedValueOnce(Object.assign(new Error(message), { status: 409 }))
      .mockResolvedValue(stored);
    renderPage();
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Throw away' }));
    expect(await screen.findByText(message)).toBeTruthy();
    expect((screen.getByLabelText('Quantity (g)') as HTMLInputElement).value).toBe('1000');

    fireEvent.click(screen.getByRole('button', { name: 'Throw away' }));
    await waitFor(() => expect(api.throwAway).toHaveBeenCalledTimes(2));
    const [first, second] = api.throwAway.mock.calls.map((c) => c[0]);
    expect(second.requestId).not.toBe(first.requestId);
    expect({ ...second, requestId: '' }).toEqual({ ...first, requestId: '' });
  });

  it('an unreadable quantity is flagged and blocks the submit', async () => {
    renderPage();
    await fillForm('1,000');
    expect(screen.getByText('Enter a whole number')).toBeTruthy();
    expect((screen.getByLabelText('Quantity (g)') as HTMLInputElement).value).toBe('1,000');
    expect((screen.getByRole('button', { name: 'Throw away' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});
