/** @vitest-environment jsdom */
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { Box } from '@inventory-platform/ui-kit';
import type { SellActionControls } from '@inventory-platform/routing';
import type { CafeKot } from '../types/kot';
import { CafeKotBar } from './CafeKotBar';

/**
 * The bar on Sell for a table (cafe-dine-in-ux C1–C3, C7): the screen's main button sends and
 * pays through it. `CafeKotBar.test.tsx` covers the plain Sell bar, which must not change.
 */

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
    clear: () => Object.keys(store).forEach((k) => delete store[k]),
  } as unknown as Storage;
});

const kotApi = vi.hoisted(() => ({
  punch: vi.fn(),
  reprint: vi.fn(),
  listBillKots: vi.fn(),
  getKotPdf: vi.fn(),
  counterWaiting: vi.fn(),
  counterServed: vi.fn(),
  counterNotServed: vi.fn(),
}));
const cart = vi.hoisted(() => ({ get: vi.fn(), updateStatus: vi.fn() }));
const print = vi.hoisted(() => ({ bill: vi.fn() }));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-kot.api', () => ({ cafeKotApi: kotApi }));
vi.mock('../lib/printOrder', () => ({ reprintBill: print.bill }));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: notify,
}));
// The barrel reaches the shop API; the pay sheet needs only these.
vi.mock('@inventory-platform/product', () => ({
  cartApi: cart,
  roundMoney: (n: number) => Math.round(n * 100) / 100,
  tableCheckoutHref: () => '/checkout',
}));

function kot(overrides: Partial<CafeKot> = {}): CafeKot {
  return {
    kotId: 'k1',
    shopId: 'shop-1',
    purchaseId: 'p1',
    kotNo: 12,
    department: 'KITCHEN',
    roundNo: 1,
    kind: 'ISSUE',
    lines: [{ lineId: 'l1', name: 'Masala Dosa', quantity: 2, note: '' }],
    ...overrides,
  };
}

const screenOf = {
  controls: { current: null as SellActionControls | null },
  onBusyChange: vi.fn(),
  onStay: vi.fn(),
  onPaid: vi.fn(),
  onDone: vi.fn(),
  onSent: vi.fn(),
};

/** Sell, as far as the bar knows it: a place beside the main button, and the main button. */
function Sell({ customerName = '' }: { customerName?: string }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  return (
    <>
      <Box data-testid="order">
        <CafeKotBar
          purchaseId="p1"
          onSent={screenOf.onSent}
          table={{
            tableId: 't3',
            tableName: 'T3',
            multiple: false,
            customerName,
            controls: screenOf.controls,
            optionsHost: host,
            onBusyChange: screenOf.onBusyChange,
            onStay: screenOf.onStay,
            onPaid: screenOf.onPaid,
            onDone: screenOf.onDone,
          }}
        />
      </Box>
      <Box data-testid="bar">
        <Box ref={setHost} />
      </Box>
    </>
  );
}
function show(customerName?: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Sell customerName={customerName} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const send = () => act(async () => screenOf.controls.current?.send());
const order = () => within(screen.getByTestId('order'));

beforeEach(() => {
  window.URL.createObjectURL = vi.fn(() => 'blob:kot');
  window.URL.revokeObjectURL = vi.fn();
  vi.spyOn(window, 'open').mockImplementation(
    () => ({ addEventListener: vi.fn(), print: vi.fn() } as unknown as Window),
  );
  kotApi.listBillKots.mockResolvedValue([]);
  kotApi.counterWaiting.mockResolvedValue([]);
  kotApi.getKotPdf.mockResolvedValue(new Blob());
  cart.get.mockResolvedValue({
    purchaseId: 'p1',
    status: 'CREATED',
    grandTotal: 860,
    items: [{ name: 'Thali', quantity: 2, baseQuantity: 2, kotSentQuantity: 2, totalAmount: 860 }],
  });
  cart.updateStatus.mockImplementation(async (call: { status: string }) => ({
    purchaseId: 'p1',
    status: call.status,
    grandTotal: 860,
  }));
  print.bill.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe('CafeKotBar on a table', () => {
  it('has no button of its own: only the Take away tick, beside the main button', async () => {
    show();
    const tick = await within(screen.getByTestId('bar')).findByRole('checkbox', {
      name: 'Take away',
    });
    expect((tick as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByRole('button', { name: 'Print KOT' })).toBeNull();
    expect(screen.queryByText('Only new items are sent')).toBeNull();
    // Nothing sent yet: the kitchen block takes no room in the order.
    expect(screen.getByTestId('order').textContent).toBe('');
  });

  it('sends the round as take away when the tick is on', async () => {
    kotApi.punch.mockResolvedValue([kot({ orderType: 'TAKE_AWAY' })]);
    show();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Take away' }));
    await send();
    await waitFor(() => expect(kotApi.punch).toHaveBeenCalledTimes(1));
    expect(kotApi.punch.mock.calls[0][2]).toBe('TAKE_AWAY');
  });

  it('goes back to the board with a message once the ticket is sent and printed (C2)', async () => {
    kotApi.punch.mockResolvedValue([kot()]);
    show();
    await send();
    await waitFor(() => expect(screenOf.onDone).toHaveBeenCalledTimes(1));
    expect(kotApi.getKotPdf).toHaveBeenCalledWith('k1');
    expect(notify.success).toHaveBeenCalledWith('T3 sent to kitchen');
    expect(screenOf.onSent).toHaveBeenCalledTimes(1);
    expect(screenOf.onStay).not.toHaveBeenCalled();
    expect(screenOf.onBusyChange).toHaveBeenCalledWith(true);
    expect(screenOf.onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it('stays when the ticket was sent but did not print, with Retry in view', async () => {
    kotApi.punch.mockResolvedValue([kot()]);
    kotApi.getKotPdf.mockRejectedValueOnce(new Error('printer offline'));
    show();
    await send();
    await waitFor(() => expect(screenOf.onStay).toHaveBeenCalledTimes(1));
    expect(screenOf.onDone).not.toHaveBeenCalled();
    expect(notify.success).not.toHaveBeenCalled();
    expect(order().getByText(/Sent 1 kitchen ticket/)).toBeTruthy();
    // The list opens by itself: the ticket needs a press.
    expect(order().getByText('KOT 12 · KITCHEN · Failed')).toBeTruthy();
    fireEvent.click(order().getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(kotApi.getKotPdf).toHaveBeenCalledTimes(2));
    // On paper now: the list folds back into its one line.
    expect(await order().findByRole('button', { name: '1 ticket sent · Reprint' })).toBeTruthy();
    // A retry is the cashier's own press; the screen does not leave under them.
    expect(screenOf.onDone).not.toHaveBeenCalled();
  });

  it('prints every ticket of a round for two stations, then leaves', async () => {
    kotApi.punch.mockResolvedValue([kot(), kot({ kotId: 'k2', kotNo: 13, department: 'BAR' })]);
    show();
    await send();
    await waitFor(() => expect(screenOf.onDone).toHaveBeenCalledTimes(1));
    expect(kotApi.getKotPdf.mock.calls.map(([kotId]) => kotId)).toEqual(['k1', 'k2']);
    expect(screenOf.onStay).not.toHaveBeenCalled();
  });

  it('stays when one of two tickets did not print, and says which', async () => {
    kotApi.punch.mockResolvedValue([kot(), kot({ kotId: 'k2', kotNo: 13, department: 'BAR' })]);
    kotApi.getKotPdf.mockResolvedValueOnce(new Blob()).mockRejectedValueOnce(new Error('offline'));
    show();
    await send();
    await waitFor(() => expect(screenOf.onStay).toHaveBeenCalledTimes(1));
    expect(order().getByText('Sent 2 kitchen tickets. Opening them to print…')).toBeTruthy();
    expect(order().getByText('KOT 12 · KITCHEN · Printed')).toBeTruthy();
    expect(order().getByText('KOT 13 · BAR · Failed')).toBeTruthy();
    expect(screenOf.onDone).not.toHaveBeenCalled();
  });

  it('stays and says so when the kitchen could not be reached, or has it all', async () => {
    kotApi.punch.mockRejectedValueOnce(new Error('Network down'));
    show();
    await send();
    expect((await order().findByRole('alert')).textContent).toBe(
      'Could not send to the kitchen: Network down',
    );
    expect(screenOf.onStay).toHaveBeenCalledTimes(1);
    kotApi.punch.mockResolvedValueOnce([]);
    await send();
    expect(await order().findByText(/Nothing new to send/)).toBeTruthy();
    expect(screenOf.onStay).toHaveBeenCalledTimes(2);
    expect(screenOf.onDone).not.toHaveBeenCalled();
  });

  it('folds the tickets sent before into one line that opens the list (C7)', async () => {
    kotApi.listBillKots.mockResolvedValue([kot(), kot({ kotId: 'k2', kotNo: 13 })]);
    show();
    const line = await order().findByRole('button', { name: '2 tickets sent · Reprint' });
    expect(line.getAttribute('aria-expanded')).toBe('false');
    expect(order().queryByText(/KOT 12/)).toBeNull();
    fireEvent.click(line);
    expect(order().getByText('KOT 12 · KITCHEN · Sent')).toBeTruthy();
    expect(order().getAllByRole('button', { name: 'Reprint' })).toHaveLength(2);
    fireEvent.click(order().getByRole('button', { name: '2 tickets sent · Hide' }));
    expect(order().queryByText(/KOT 12/)).toBeNull();
  });

  it('says "1 ticket sent" for one', async () => {
    kotApi.listBillKots.mockResolvedValue([kot()]);
    show();
    expect(await order().findByRole('button', { name: '1 ticket sent · Reprint' })).toBeTruthy();
  });
});

describe('the pay sheet on Sell (C1, C3)', () => {
  const pay = () => act(async () => screenOf.controls.current?.pay());

  it('is the board’s sheet, for this table and customer, and leaves for the board once paid', async () => {
    show('Rahul');
    await screen.findByRole('checkbox', { name: 'Take away' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await pay();
    const sheet = within(await screen.findByRole('dialog', { name: 'Pay · T3 · Rahul' }));
    expect(cart.get).toHaveBeenCalledWith('p1');
    fireEvent.click(await sheet.findByRole('button', { name: 'Cash' }));
    fireEvent.click(await sheet.findByRole('button', { name: 'Confirm cash ₹860' }));
    await waitFor(() => expect(screenOf.onDone).toHaveBeenCalledTimes(1));
    expect(cart.updateStatus.mock.calls.map(([call]) => call.status)).toEqual([
      'PENDING',
      'COMPLETED',
    ]);
    expect(cart.updateStatus.mock.calls[1][0]).toMatchObject({
      paymentMethod: 'CASH',
      cashAmount: 860,
    });
    expect(notify.success).toHaveBeenCalledWith('T3 paid ₹860 · Cash');
    // Told before the bill prints, so the screen stops saving to a paid bill at once.
    expect(screenOf.onPaid).toHaveBeenCalledTimes(1);
    expect(screenOf.onPaid.mock.invocationCallOrder[0]).toBeLessThan(
      print.bill.mock.invocationCallOrder[0],
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps "Paid. Bill not printed" up, and leaves only when it is closed', async () => {
    print.bill.mockRejectedValue(new Error('no printer'));
    show();
    await pay();
    fireEvent.click(await screen.findByRole('button', { name: 'Cash' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm cash ₹860' }));
    expect(await screen.findByText('Paid. Bill not printed')).toBeTruthy();
    expect(screenOf.onPaid).toHaveBeenCalledTimes(1);
    expect(screenOf.onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screenOf.onDone).toHaveBeenCalledTimes(1);
  });

  it('stays on Sell when the sheet is cancelled or the payment fails, and reads the bill again', async () => {
    cart.updateStatus.mockRejectedValueOnce(new Error('Server said no'));
    show();
    await pay();
    const sheet = within(await screen.findByRole('dialog', { name: 'Pay · T3 · Guest' }));
    fireEvent.click(await sheet.findByRole('button', { name: 'Cash' }));
    fireEvent.click(await sheet.findByRole('button', { name: 'Confirm cash ₹860' }));
    expect(await sheet.findByText('Server said no')).toBeTruthy();
    fireEvent.click(sheet.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screenOf.onPaid).not.toHaveBeenCalled();
    expect(screenOf.onDone).not.toHaveBeenCalled();
    expect(screenOf.onSent).toHaveBeenCalledTimes(1);
  });
});

describe('the counter on plain Sell: quick pay', () => {
  const counter = {
    controls: { current: null as { pay: (purchaseId: string) => void } | null },
    onPaid: vi.fn(),
  };
  function showCounter() {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter>
          <CafeKotBar
            purchaseId="p1"
            onSent={screenOf.onSent}
            newLineCount={2}
            counter={{ controls: counter.controls, label: 'Token 14', onPaid: counter.onPaid }}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('keeps its own Print KOT, says how many items are new, and pays through the same sheet', async () => {
    showCounter();
    expect(await screen.findByRole('button', { name: 'Print KOT · 2 new' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Eat here' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    await act(async () => counter.controls.current?.pay('p1'));
    const sheet = within(await screen.findByRole('dialog', { name: 'Pay · Token 14' }));
    fireEvent.click(await sheet.findByRole('button', { name: 'Online UPI or card' }));
    await waitFor(() => expect(counter.onPaid).toHaveBeenCalledTimes(1));
    expect(notify.success).toHaveBeenCalledWith('Token 14 paid ₹860 · Online');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('starts no new bill when the sheet is closed unpaid, and reads the bill again', async () => {
    showCounter();
    await act(async () => counter.controls.current?.pay('p1'));
    fireEvent.click(await screen.findByRole('button', { name: 'Close dialog' }));
    expect(counter.onPaid).not.toHaveBeenCalled();
    expect(screenOf.onSent).toHaveBeenCalledTimes(1);
  });

  it('keeps paid tokens whose food is not served in view, until Served (I8)', async () => {
    kotApi.counterWaiting.mockResolvedValue([
      {
        purchaseId: 'p0',
        tokenNo: '13',
        customerName: null,
        grandTotal: 120,
        paymentMethod: 'CASH',
        paidAt: '2026-12-31T05:35:00Z',
        itemCount: 2,
        takeAway: true,
      },
    ]);
    kotApi.counterServed.mockResolvedValue(undefined);
    showCounter();
    const strip = within(await screen.findByRole('region', { name: 'Paid, waiting for food' }));
    expect(strip.getByText('Token 13')).toBeTruthy();
    expect(strip.getByText('Take away')).toBeTruthy();
    expect(strip.getByText('₹120 · Cash · 11:05 am · 2 items')).toBeTruthy();
    kotApi.counterWaiting.mockResolvedValue([]);
    fireEvent.click(strip.getByRole('button', { name: 'Served, Token 13' }));
    await waitFor(() => expect(kotApi.counterServed).toHaveBeenCalledWith('p0'));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Token 13 served'));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Paid, waiting for food' })).toBeNull(),
    );
  });
});
