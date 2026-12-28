import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShopVoucherSettings } from './ShopVoucherSettings';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  setActive: vi.fn(),
  remove: vi.fn(),
}));
vi.mock('../api/voucher.api', () => ({ voucherApi: api }));

const used = {
  code: 'SAVE10',
  percent: true,
  value: 10,
  usedCount: 2,
  active: true,
  showToCustomers: true,
  running: true,
};

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ShopVoucherSettings />
    </QueryClientProvider>,
  );
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('ShopVoucherSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.list.mockResolvedValue({ available: true, vouchers: [used] });
    api.create.mockResolvedValue(used);
    api.setActive.mockResolvedValue(used);
  });
  afterEach(cleanup);

  it('makes a voucher from the form, leaving empty limits out', async () => {
    show();
    await screen.findByText('SAVE10');

    type('Code', 'diwali');
    type('Amount off (₹)', '50');
    type('Minimum bill (₹)', '500');
    fireEvent.click(screen.getByRole('button', { name: 'Make voucher' }));

    await waitFor(() =>
      expect(api.create).toHaveBeenCalledWith({
        code: 'diwali',
        percent: false,
        value: 50,
        minimumBill: 500,
        usesPerCustomer: 1,
        showToCustomers: true,
      }),
    );
  });

  it('offers no delete for a used voucher, only switching it off', async () => {
    show();
    await screen.findByText('SAVE10');

    expect(screen.queryByRole('button', { name: 'Delete SAVE10' })).toBeNull();
    fireEvent.click(screen.getByLabelText('SAVE10 is on'));

    await waitFor(() => expect(api.setActive).toHaveBeenCalledWith('SAVE10', false));
  });

  it('shows a shop without the module what to buy', async () => {
    api.list.mockResolvedValue({ available: false, vouchers: [] });
    show();

    expect(await screen.findByText(/CRM \+ Loyalty add-on/)).toBeTruthy();
    expect(screen.queryByLabelText('Code')).toBeNull();
  });
});
