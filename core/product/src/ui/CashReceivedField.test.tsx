/** @vitest-environment jsdom */
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@inventory-platform/api-client';
import { CashReceivedField } from './CashReceivedField';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
});
const cart = vi.hoisted(() => ({ previewCashChange: vi.fn() }));
vi.mock('../api/cart.api', () => ({ cartApi: cart }));

function Harness({ cashDue = 1350 }: { cashDue?: number }) {
  const [value, setValue] = useState('');
  return <CashReceivedField cashDue={cashDue} value={value} onChange={setValue} />;
}

function renderField(cashDue?: number) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Harness cashDue={cashDue} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CashReceivedField', () => {
  it('asks nothing and shows no refund while the box is empty', async () => {
    renderField();
    await new Promise((r) => setTimeout(r, 400));
    expect(cart.previewCashChange).not.toHaveBeenCalled();
    expect(screen.queryByText(/Amount refund/)).toBeNull();
  });

  it('shows the amount refund the API works out, read-only', async () => {
    cart.previewCashChange.mockResolvedValue({ changeReturned: 200 });
    renderField();
    fireEvent.change(screen.getByLabelText('Customer paid (optional)'), {
      target: { value: '1550' },
    });
    expect(await screen.findByText('Amount refund ₹200.00')).toBeTruthy();
    expect(cart.previewCashChange).toHaveBeenCalledWith({ cashDue: 1350, cashReceived: 1550 });
    expect(screen.queryByLabelText('Amount refund')).toBeNull();
  });

  it("shows the API's reason when the amount cannot be accepted", async () => {
    cart.previewCashChange.mockRejectedValue(
      new ApiError('Customer paid is less than the cash due', { status: 400 }),
    );
    renderField();
    fireEvent.change(screen.getByLabelText('Customer paid (optional)'), {
      target: { value: '1000' },
    });
    await waitFor(() =>
      expect(screen.getByText('Customer paid is less than the cash due')).toBeTruthy(),
    );
    expect(screen.queryByText(/Amount refund/)).toBeNull();
  });

  it('never shows the refund of an earlier amount beside a new one', async () => {
    let answer: (v: { changeReturned: number }) => void = () => undefined;
    cart.previewCashChange.mockImplementation(({ cashReceived }: { cashReceived: number }) =>
      cashReceived === 1500
        ? Promise.resolve({ changeReturned: 150 })
        : new Promise((resolve) => {
            answer = resolve;
          }),
    );
    renderField();
    const input = screen.getByLabelText('Customer paid (optional)');
    fireEvent.change(input, { target: { value: '1500' } });
    await screen.findByText('Amount refund ₹150.00');

    fireEvent.change(input, { target: { value: '1600' } });
    expect(screen.queryByText('Amount refund ₹150.00')).toBeNull();
    expect(screen.getByText('Amount refund …')).toBeTruthy();
    await waitFor(() => expect(cart.previewCashChange).toHaveBeenCalledTimes(2));
    expect(screen.getByText('Amount refund …')).toBeTruthy();

    answer({ changeReturned: 250 });
    expect(await screen.findByText('Amount refund ₹250.00')).toBeTruthy();
  });

  it('drops an old error as soon as the amount changes', async () => {
    cart.previewCashChange.mockRejectedValueOnce(
      new ApiError('Customer paid is less than the cash due', { status: 400 }),
    );
    renderField();
    const input = screen.getByLabelText('Customer paid (optional)');
    fireEvent.change(input, { target: { value: '1000' } });
    await screen.findByText('Customer paid is less than the cash due');

    cart.previewCashChange.mockReturnValue(new Promise(() => undefined));
    fireEvent.change(input, { target: { value: '1400' } });
    expect(screen.queryByText('Customer paid is less than the cash due')).toBeNull();
  });

  it('says so when the text is not an amount, and does not ask the API', async () => {
    renderField();
    fireEvent.change(screen.getByLabelText('Customer paid (optional)'), {
      target: { value: '15o0' },
    });
    expect(screen.getByText('Enter the amount as a number, like 1500')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 400));
    expect(cart.previewCashChange).not.toHaveBeenCalled();
    expect(screen.queryByText(/Amount refund/)).toBeNull();
  });

  it('drops the refund when the box is cleared again', async () => {
    cart.previewCashChange.mockResolvedValue({ changeReturned: 200 });
    renderField();
    const input = screen.getByLabelText('Customer paid (optional)');
    fireEvent.change(input, { target: { value: '1550' } });
    await screen.findByText('Amount refund ₹200.00');
    fireEvent.change(input, { target: { value: '' } });
    expect(screen.queryByText(/Amount refund/)).toBeNull();
  });
});
