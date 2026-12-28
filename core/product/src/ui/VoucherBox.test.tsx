import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VoucherBox } from './VoucherBox';

const queries = vi.hoisted(() => ({ vouchers: vi.fn() }));
vi.mock('@inventory-platform/user', () => ({
  useShopVouchersQuery: () => queries.vouchers(),
}));
const cart = vi.hoisted(() => ({ setVoucher: vi.fn() }));
vi.mock('../api/cart.api', () => ({ cartApi: cart }));

const onSaved = vi.fn();
const onError = vi.fn();

function show(applied?: { code: string; discount?: number }) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <VoucherBox purchaseId="p1" applied={applied} onSaved={onSaved} onError={onError} />
    </QueryClientProvider>,
  );
}

describe('VoucherBox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queries.vouchers.mockReturnValue({
      data: {
        available: true,
        vouchers: [
          { code: 'SAVE10', offerText: '10% off', running: true },
          { code: 'OLD', running: false },
        ],
      },
    });
    cart.setVoucher.mockResolvedValue({ purchaseId: 'p1' });
  });
  afterEach(cleanup);

  it('applies a typed code and hands back the bill the server priced', async () => {
    show();
    fireEvent.change(screen.getByLabelText('Voucher code'), { target: { value: 'save10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ purchaseId: 'p1' }));
    expect(cart.setVoucher).toHaveBeenCalledWith('p1', 'save10');
  });

  it('lists only running vouchers and applies one with a press', async () => {
    show();
    expect(screen.queryByRole('button', { name: /OLD/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'SAVE10 · 10% off' }));

    await waitFor(() => expect(cart.setVoucher).toHaveBeenCalledWith('p1', 'SAVE10'));
  });

  it("shows the server's reason when a code is refused", async () => {
    cart.setVoucher.mockRejectedValue(new Error('This voucher has ended'));
    show();
    fireEvent.change(screen.getByLabelText('Voucher code'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith('This voucher has ended'));
  });

  it('shows what the applied voucher takes off and removes it', async () => {
    show({ code: 'SAVE10', discount: 100 });
    expect(screen.getByText('SAVE10 takes ₹100.00 off, GST included.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove voucher' }));

    await waitFor(() => expect(cart.setVoucher).toHaveBeenCalledWith('p1', ''));
  });

  it('is not there for a shop without the module', () => {
    queries.vouchers.mockReturnValue({ data: { available: false, vouchers: [] } });
    show();

    expect(screen.queryByLabelText('Voucher code')).toBeNull();
  });
});
