/** @vitest-environment jsdom */
import { installMemoryLocalStorage } from '../testing/memoryStorage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { TableOrderPage } from './TableOrderPage';
import { GuestApiError } from '../api/cafe-guest.api';
import type { GuestMenu, GuestOrder } from '../types/guest';

const api = vi.hoisted(() => ({
  menu: vi.fn(),
  firstOrder: vi.fn(),
  reorder: vi.fn(),
  orders: vi.fn(),
  paidClaim: vi.fn(),
}));

vi.mock('../api/cafe-guest.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/cafe-guest.api')>()),
  cafeGuestApi: api,
}));

const menu: GuestMenu = {
  shopName: 'Brew Co',
  tableName: 'Table 4',
  pricesIncludeGst: true,
  paymentTiming: 'PAY_FIRST',
  upiId: 'brew@upi',
  upiQrImageUrl: null,
  sections: [
    {
      title: 'Coffee',
      items: [
        { sellableRef: 'menu:latte', name: 'Latte', price: 120, portions: null, soldOut: false },
        {
          sellableRef: 'menu:mocha',
          name: 'Mocha',
          price: null,
          portions: [{ id: 'l', name: 'Large', price: 180 }],
          soldOut: false,
        },
        { sellableRef: 'menu:cake', name: 'Cake', price: 90, portions: null, soldOut: true },
      ],
    },
  ],
};

const order = (over: Partial<GuestOrder> = {}): GuestOrder => ({
  id: 'o1',
  orderNo: 12,
  tableName: 'Table 4',
  status: 'AWAITING_PAYMENT',
  lines: [{ name: 'Latte', quantity: 2, unitPrice: 120, lineTotal: 240, note: null }],
  amount: 240,
  paid: 0,
  balance: 240,
  payAmount: 240,
  soldOut: false,
  createdAt: '',
  groupSecret: 'secret-1',
  ...over,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/t/tok1']}>
        <Routes>
          <Route path="/t/:qrToken" element={<TableOrderPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TableOrderPage', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    api.menu.mockResolvedValue(menu);
    api.orders.mockResolvedValue([]);
    api.firstOrder.mockResolvedValue(order());
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('shows the menu with portions and sold-out items', async () => {
    renderPage();
    expect(await screen.findByText('Brew Co')).toBeTruthy();
    expect(screen.getByText('Mocha · Large')).toBeTruthy();
    expect(screen.getByText('Sold out')).toBeTruthy();
  });

  it('places the first order with the picked refs, remembers the guest and keeps the session secret', async () => {
    renderPage();
    await screen.findByText('Brew Co');
    fireEvent.click(screen.getByRole('button', { name: 'Add one Latte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add one Latte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add one Mocha · Large' }));
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Asha' } });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));

    await waitFor(() => expect(api.firstOrder).toHaveBeenCalledTimes(1));
    const [token, input, key] = api.firstOrder.mock.calls[0];
    expect(token).toBe('tok1');
    expect(input).toEqual({
      name: 'Asha',
      phone: '9876543210',
      lines: [
        { sellableRef: 'menu:latte', quantity: 2 },
        { sellableRef: 'menu:mocha@l', quantity: 1 },
      ],
    });
    expect(typeof key).toBe('string');
    await waitFor(() =>
      expect(window.localStorage.getItem('stockkart.cafe.session.tok1')).toBe('secret-1'),
    );
    expect(JSON.parse(window.localStorage.getItem('stockkart.cafe.guest') ?? '{}')).toEqual({
      name: 'Asha',
      phone: '9876543210',
    });
  });

  it('keeps Place order off until a name and phone are given', async () => {
    renderPage();
    await screen.findByText('Brew Co');
    fireEvent.click(screen.getByRole('button', { name: 'Add one Latte' }));
    expect(
      (screen.getByRole('button', { name: /Place order/ }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('shows the server amounts, the UPI id and an I have paid button for an unpaid order', async () => {
    window.localStorage.setItem('stockkart.cafe.session.tok1', 'secret-1');
    api.orders.mockResolvedValue([order()]);
    api.paidClaim.mockResolvedValue(order({ status: 'CUSTOMER_SAYS_PAID' }));
    renderPage();
    expect(await screen.findByText('Total ₹240.00')).toBeTruthy();
    expect(screen.getByText('Pay ₹240.00 for this order')).toBeTruthy();
    expect(screen.queryByText(/Collect/)).toBeNull();
    expect(screen.getByText('Pay by UPI to brew@upi')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'I have paid' }));
    await waitFor(() => expect(api.paidClaim).toHaveBeenCalledWith('secret-1', 'o1'));
  });

  it('says so when I have paid fails, instead of failing silently', async () => {
    window.localStorage.setItem('stockkart.cafe.session.tok1', 'secret-1');
    api.orders.mockResolvedValue([order()]);
    api.paidClaim.mockRejectedValue(new Error('offline'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'I have paid' }));
    expect(await screen.findByText(/could not tell the cafe you paid/)).toBeTruthy();
  });

  it('makes the quantity buttons touch size', async () => {
    renderPage();
    await screen.findByText('Brew Co');
    const button = screen.getByRole('button', { name: 'Add one Latte' });
    expect(button.className).toMatch(/size-lg/);
  });

  it('drops the session secret when the cashier has closed the session', async () => {
    window.localStorage.setItem('stockkart.cafe.session.tok1', 'old');
    api.orders.mockRejectedValue(new GuestApiError('Session closed', 410));
    renderPage();
    expect(
      await screen.findByText('Your table session has ended. You can order again.'),
    ).toBeTruthy();
    expect(window.localStorage.getItem('stockkart.cafe.session.tok1')).toBeNull();
  });

  it('warns a phone with no session that the table is taken, and still lets it order', async () => {
    api.menu.mockResolvedValue({ ...menu, tableTaken: true });
    renderPage();
    expect(
      await screen.findByText('This table is already taken. Please ask the staff.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add one Latte' }));
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Asha' } });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await waitFor(() => expect(api.firstOrder).toHaveBeenCalledTimes(1));
  });

  it('does not tell a phone with a session that its own table is taken', async () => {
    window.localStorage.setItem('stockkart.cafe.session.tok1', 'secret-1');
    api.menu.mockResolvedValue({ ...menu, tableTaken: true });
    renderPage();
    await screen.findByText('Brew Co');
    expect(screen.queryByText(/already taken/)).toBeNull();
  });

  it('asks again whether the table is taken once its session has ended', async () => {
    window.localStorage.setItem('stockkart.cafe.session.tok1', 'old');
    api.menu.mockResolvedValueOnce({ ...menu, tableTaken: true });
    api.orders.mockRejectedValue(new GuestApiError('Session closed', 410));
    renderPage();
    await screen.findByText('Your table session has ended. You can order again.');
    await waitFor(() => expect(api.menu).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(/already taken/)).toBeNull());
  });

  it('keeps the menu up when the re-read after a closed session fails', async () => {
    window.localStorage.setItem('stockkart.cafe.session.tok1', 'old');
    api.menu.mockResolvedValueOnce(menu).mockRejectedValue(new Error('offline'));
    api.orders.mockRejectedValue(new GuestApiError('Session closed', 410));
    renderPage();
    await screen.findByText('Your table session has ended. You can order again.');
    await waitFor(() => expect(api.menu).toHaveBeenCalledTimes(2));
    // Let the failed re-read reach the screen before looking.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByText('Brew Co')).toBeTruthy();
    expect(screen.queryByText(/not taking orders/)).toBeNull();
  });

  it('says so when the table is not taking orders', async () => {
    api.menu.mockRejectedValue(new GuestApiError('Not found', 404));
    renderPage();
    expect(await screen.findByText(/not taking orders/)).toBeTruthy();
  });
});
