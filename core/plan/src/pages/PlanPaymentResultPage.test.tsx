import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { ApiError } from '@inventory-platform/api-client';
import { Text } from '@inventory-platform/ui-kit';
import type { PlanOrderResultResponse } from '@inventory-platform/plan/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readPendingVerify, savePendingVerify } from '../checkout/pendingVerify';
import { planKeys } from '../queries/keys';
import { PlanPaymentResultPage } from './PlanPaymentResultPage';

// This jsdom has no Web Storage; the api client reads localStorage on import and the page keeps
// unconfirmed payments in sessionStorage.
vi.hoisted(() => {
  const memory = (): Storage => {
    const data = new Map<string, string>();
    return {
      get length() {
        return data.size;
      },
      clear: () => data.clear(),
      getItem: (k: string) => data.get(k) ?? null,
      key: (i: number) => [...data.keys()][i] ?? null,
      removeItem: (k: string) => void data.delete(k),
      setItem: (k: string, v: string) => void data.set(k, String(v)),
    };
  };
  Object.defineProperty(globalThis, 'localStorage', { value: memory(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: memory(), configurable: true });
});

const getOrderResult = vi.fn();
const verifyPayment = vi.fn();
const downloadReceipt = vi.fn();
const saveFile = vi.fn();
vi.mock('../api/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/download')>()),
  triggerBlobDownload: (blob: Blob, name: string) => saveFile(blob, name),
}));
vi.mock('../api/plans.api', () => ({
  plansApi: {
    getOrderResult: (id: string) => getOrderResult(id),
    verifyPayment: (req: unknown) => verifyPayment(req),
    downloadReceipt: (id: string) => downloadReceipt(id),
  },
}));

const fetchPlanStatus = vi.fn(() => Promise.resolve());
vi.mock('@inventory-platform/session', () => ({
  useAuthStore: () => ({ user: { shopId: 'shop-1' } }),
  usePlanStatusStore: (select: (s: { fetchPlanStatus: typeof fetchPlanStatus }) => unknown) =>
    select({ fetchPlanStatus }),
}));

function result(overrides: Partial<PlanOrderResultResponse> = {}): PlanOrderResultResponse {
  return {
    orderId: 'o1',
    status: 'FULFILLED',
    result: 'SUCCESS',
    message: 'Your payment is complete and your plan is active.',
    polling: false,
    provider: 'razorpay',
    transactionId: 'pay_ABC',
    paymentMethod: 'upi',
    createdAt: '2026-12-03T07:27:00Z',
    paidAt: '2026-12-03T07:28:00Z',
    planName: 'Pro',
    addOnOnly: false,
    durationMonths: 12,
    items: [
      {
        type: 'PLAN',
        code: 'PRO',
        name: 'Pro plan',
        quantity: 1,
        unitPrice: 4999,
        discount: 0,
        voucherCode: null,
        walletCredit: null,
        lineTotal: 4999,
      },
    ],
    subtotal: 4999,
    discountTotal: 0,
    walletCredit: 0,
    upgradeCredit: null,
    upgradeFromPlanName: null,
    amount: 4999,
    currency: 'INR',
    validTill: '2027-12-03T00:00:00Z',
    retryPlanId: null,
    refundedAmount: null,
    refundedAt: null,
    taxableAmount: null,
    gstAmount: null,
    gstRatePercent: null,
    receiptNumber: 'SKR/2026-27/000123',
    receiptAvailable: true,
    ...overrides,
  };
}

const pending = (o: Partial<PlanOrderResultResponse> = {}) =>
  result({
    status: 'PAYMENT_PENDING',
    result: 'PENDING',
    message: 'Waiting for Razorpay to confirm your payment.',
    polling: true,
    transactionId: null,
    paidAt: null,
    validTill: null,
    receiptNumber: null,
    receiptAvailable: false,
    ...o,
  });

function Where() {
  const location = useLocation();
  return <Text data-testid="where">{location.pathname + location.search}</Text>;
}

function renderAt(url: string, client = newClient()) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/dashboard/plan-payment/result" element={<PlanPaymentResultPage />} />
          <Route path="*" element={null} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

const where = () => screen.getByTestId('where').textContent;
const flush = () => act(() => vi.advanceTimersByTimeAsync(0));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const click = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await flush();
};

describe('PlanPaymentResultPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    saveFile.mockClear();
    downloadReceipt.mockReset();
    // jsdom reports the page as not visible; React Query skips interval refetches then.
    focusManager.setFocused(true);
    sessionStorage.clear();
    getOrderResult.mockReset();
    verifyPayment.mockReset();
    fetchPlanStatus.mockClear();
  });
  afterEach(() => {
    focusManager.setFocused(undefined);
    vi.useRealTimers();
  });

  it('shows a successful payment with its transaction id (not the order id) and what was bought', async () => {
    getOrderResult.mockResolvedValue(result());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('heading', { name: 'Payment successful' })).toBeInTheDocument();
    expect(screen.getByText('pay_ABC')).toBeInTheDocument();
    expect(screen.getByText('Transaction ID')).toBeInTheDocument();
    expect(screen.queryByText('o1')).not.toBeInTheDocument();
    expect(screen.queryByText('Order ID')).not.toBeInTheDocument();
    expect(screen.getByText('Pro plan × 1')).toBeInTheDocument();
    expect(screen.getByText('Total paid')).toBeInTheDocument();
    expect(screen.getAllByText('₹4,999.00').length).toBeGreaterThan(0);
    expect(screen.getByText('Plan valid till')).toBeInTheDocument();
  });

  it('thanks the shop, lists the items as cards with what was paid, and has no Share button', async () => {
    getOrderResult.mockResolvedValue(result());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByText('Thank you for choosing StockKart')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Items you bought/ })).toBeInTheDocument();
    expect(screen.getByText(/you paid/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /share/i })).not.toBeInTheDocument();
  });

  it('Download receipt saves the PDF the API makes, named after the receipt number', async () => {
    getOrderResult.mockResolvedValue(result());
    const pdf = new Blob(['%PDF']);
    downloadReceipt.mockResolvedValue(pdf);
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    await click('Download receipt');

    expect(downloadReceipt).toHaveBeenCalledWith('o1');
    expect(saveFile).toHaveBeenCalledWith(pdf, 'StockKart-receipt-SKR-2026-27-000123.pdf');
  });

  it('says so when the receipt could not be downloaded', async () => {
    getOrderResult.mockResolvedValue(result());
    downloadReceipt.mockRejectedValue(new Error('boom'));
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    await click('Download receipt');

    expect(screen.getByText('Could not download the receipt. Try again.')).toBeInTheDocument();
    expect(saveFile).not.toHaveBeenCalled();
  });

  it('offers the receipt of a payment still being applied (money taken)', async () => {
    getOrderResult.mockResolvedValue(
      result({ status: 'PAID', result: 'PROCESSING', receiptNumber: null, receiptAvailable: true }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('button', { name: 'Download receipt' })).toBeInTheDocument();
  });

  it('does not say "bought" or "you paid" for an order that was not paid', async () => {
    getOrderResult.mockResolvedValue(
      result({
        status: 'PAYMENT_FAILED',
        result: 'FAILED',
        message: 'Payment could not be completed.',
      }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('heading', { name: /Items in this order/ })).toBeInTheDocument();
    expect(screen.queryByText(/you paid/i)).not.toBeInTheDocument();
    expect(screen.getByText(/price: ₹4,999.00/i)).toBeInTheDocument();
    expect(screen.queryByText('Thank you for choosing StockKart')).not.toBeInTheDocument();
  });

  it('offers no receipt until the payment went through', async () => {
    getOrderResult.mockResolvedValue(pending());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.queryByRole('button', { name: 'Download receipt' })).not.toBeInTheDocument();
  });

  it('shows Paid from wallet when no gateway was involved', async () => {
    getOrderResult.mockResolvedValue(result({ provider: 'wallet', transactionId: null }));
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByText('Paid from wallet')).toBeInTheDocument();
  });

  it('refreshes plan status and entitlements on a first-load success, then counts down', async () => {
    getOrderResult.mockResolvedValue(result());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(fetchPlanStatus).toHaveBeenCalledTimes(1);
    expect(fetchPlanStatus).toHaveBeenCalledWith({ force: true });
    expect(screen.getByText(/Going to your plan in 15s/)).toBeInTheDocument();
  });

  it('refreshes all plan data (wallet, add-ons, usage) after a wallet-paid success, but not cart quotes', async () => {
    getOrderResult.mockResolvedValue(result({ provider: 'wallet', transactionId: null }));
    const client = newClient();
    client.setQueryData(planKeys.wallet(), { balance: 500 });
    client.setQueryData(planKeys.addOns('PRO'), []);
    client.setQueryData(planKeys.usage(), {});
    client.setQueryData(planKeys.quotes(), {});
    renderAt('/dashboard/plan-payment/result?orderId=o1', client);
    await flush();

    expect(client.getQueryState(planKeys.wallet())?.isInvalidated).toBe(true);
    expect(client.getQueryState(planKeys.addOns('PRO'))?.isInvalidated).toBe(true);
    expect(client.getQueryState(planKeys.usage())?.isInvalidated).toBe(true);
    expect(client.getQueryState(planKeys.quotes())?.isInvalidated).toBe(false);
  });

  it('lists two lines with the same code', async () => {
    const [line] = result().items ?? [];
    if (!line) throw new Error('fixture has no lines');
    getOrderResult.mockResolvedValue(result({ items: [line, { ...line, name: 'Second copy' }] }));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByText(/Second copy/)).toBeInTheDocument();
    expect(errors.mock.calls.flat().join(' ')).not.toMatch(/same key/);
    errors.mockRestore();
  });

  it('redirects to My Plan after 15 seconds', async () => {
    getOrderResult.mockResolvedValue(result());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();
    await wait(15000);

    expect(where()).toBe('/dashboard/plan-status');
  });

  it('Continue to My Plan goes there at once', async () => {
    getOrderResult.mockResolvedValue(result());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();
    await click('Continue to My Plan');

    expect(where()).toBe('/dashboard/plan-status');
  });

  it('hides the countdown while pending and polls until it settles', async () => {
    getOrderResult.mockResolvedValueOnce(pending()).mockResolvedValue(result());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('heading', { name: 'Payment pending' })).toBeInTheDocument();
    expect(screen.queryByText(/Going to your plan/)).not.toBeInTheDocument();
    expect(fetchPlanStatus).not.toHaveBeenCalled();

    // The poll fires at 3 s; React Query hands the answer over on a later timer tick.
    await wait(3000);
    await wait(50);

    expect(screen.getByRole('heading', { name: 'Payment successful' })).toBeInTheDocument();
    expect(fetchPlanStatus).toHaveBeenCalledTimes(1);
  });

  it('stops polling after 2 minutes and offers Check again', async () => {
    getOrderResult.mockResolvedValue(pending());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();
    await wait(120000);
    await flush();
    const calls = getOrderResult.mock.calls.length;

    expect(screen.getByText(/Payment is still processing/)).toBeInTheDocument();
    await wait(10000);
    expect(getOrderResult.mock.calls.length).toBe(calls);

    await click('Check again');
    await flush();
    expect(getOrderResult.mock.calls.length).toBeGreaterThan(calls);
  });

  it('confirms a saved payment after a reload and clears it once successful', async () => {
    const request = {
      orderId: 'o1',
      razorpayPaymentId: 'pay_1',
      razorpayOrderId: 'order_rzp_1',
      razorpaySignature: 'sig',
    };
    savePendingVerify(request);
    getOrderResult.mockResolvedValueOnce(pending()).mockResolvedValue(result());
    verifyPayment.mockResolvedValue({
      success: true,
      orderId: 'o1',
      phase: 'FULFILLED',
      plan: null,
    });
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    await click('Confirm payment');
    await flush();

    expect(verifyPayment).toHaveBeenCalledWith(request);
    expect(screen.getByRole('heading', { name: 'Payment successful' })).toBeInTheDocument();
    expect(readPendingVerify('o1')).toBeNull();
  });

  it('offers Confirm payment, not Try again, on an expired order with a saved payment', async () => {
    savePendingVerify({
      orderId: 'o1',
      razorpayPaymentId: 'pay_1',
      razorpayOrderId: 'order_rzp_1',
      razorpaySignature: 'sig',
    });
    getOrderResult.mockResolvedValue(
      result({
        status: 'EXPIRED',
        result: 'EXPIRED',
        message: 'This order closed before payment.',
        retryPlanId: 'p1',
        transactionId: null,
        paidAt: null,
      }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('button', { name: 'Confirm payment' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Order expired' })).not.toBeInTheDocument();
  });

  it('drops the saved payment when verify rejects it for good, keeps it on a server error', async () => {
    const request = {
      orderId: 'o1',
      razorpayPaymentId: 'pay_1',
      razorpayOrderId: 'order_rzp_1',
      razorpaySignature: 'sig',
    };
    savePendingVerify(request);
    getOrderResult.mockResolvedValue(
      result({
        status: 'PAYMENT_FAILED',
        result: 'FAILED',
        message: 'Payment could not be completed.',
        retryPlanId: 'p1',
        transactionId: null,
      }),
    );
    verifyPayment.mockRejectedValueOnce(new ApiError('server', { status: 500 }));
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    await click('Confirm payment');
    await flush();
    expect(readPendingVerify('o1')).toEqual(request);
    expect(screen.getByRole('button', { name: 'Confirm payment' })).toBeInTheDocument();

    verifyPayment.mockRejectedValueOnce(
      new ApiError('Payment signature verification failed', { status: 400 }),
    );
    await click('Confirm payment');
    await flush();
    expect(readPendingVerify('o1')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirm payment' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('never offers Try again while the money is in', async () => {
    getOrderResult.mockResolvedValue(
      result({
        status: 'FULFILMENT_FAILED',
        result: 'PROCESSING',
        polling: false,
        message: 'Payment received, but we could not apply it to your plan yet. Contact support.',
        validTill: null,
      }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('heading', { name: 'Payment received' })).toBeInTheDocument();
    expect(screen.getByText(/Contact support/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('drops the saved payment once the API has the money (webhook already marked it paid)', async () => {
    savePendingVerify({
      orderId: 'o1',
      razorpayPaymentId: 'pay_1',
      razorpayOrderId: 'order_rzp_1',
      razorpaySignature: 'sig',
    });
    getOrderResult.mockResolvedValue(
      result({
        status: 'PAID',
        result: 'PROCESSING',
        polling: true,
        message: 'Payment received. We are applying it to your plan.',
        validTill: null,
      }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(readPendingVerify('o1')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirm payment' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Payment received. We are applying it to your plan.'),
    ).toBeInTheDocument();
  });

  it('retries a failed plan order on the payment page with no countdown', async () => {
    getOrderResult.mockResolvedValue(
      result({
        status: 'PAYMENT_FAILED',
        result: 'FAILED',
        message: 'Payment could not be completed.',
        retryPlanId: 'p1',
        transactionId: null,
      }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('heading', { name: 'Payment failed' })).toBeInTheDocument();
    expect(screen.queryByText(/Going to your plan/)).not.toBeInTheDocument();
    await wait(20000);
    expect(where()).toBe('/dashboard/plan-payment/result?orderId=o1');

    await click('Try again');
    expect(where()).toBe('/dashboard/plan-payment?planId=p1');
  });

  it('retries an expired add-on order on My Plan', async () => {
    getOrderResult.mockResolvedValue(
      result({
        status: 'EXPIRED',
        result: 'EXPIRED',
        message: 'This order closed before payment.',
        addOnOnly: true,
        retryPlanId: null,
        transactionId: null,
      }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    await click('Try again');
    expect(where()).toBe('/dashboard/plan-status');
  });

  it('shows a refund with its amount and fixed text', async () => {
    getOrderResult.mockResolvedValue(
      result({
        status: 'REFUNDED',
        result: 'REFUNDED',
        message: 'This payment was refunded.',
        refundedAmount: 4999,
      }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByRole('heading', { name: 'Payment refunded' })).toBeInTheDocument();
    expect(screen.getByText('This payment was refunded.')).toBeInTheDocument();
    expect(screen.getByText('Refunded')).toBeInTheDocument();
  });

  it('shows GST rows only when the API sends the split', async () => {
    getOrderResult.mockResolvedValue(
      result({ taxableAmount: 4236.44, gstAmount: 762.56, gstRatePercent: 18 }),
    );
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.getByText('Taxable value')).toBeInTheDocument();
    expect(screen.getByText('GST (18%)')).toBeInTheDocument();
    expect(screen.getByText('₹762.56')).toBeInTheDocument();
  });

  it('has no GST rows without the split', async () => {
    getOrderResult.mockResolvedValue(result());
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    expect(screen.queryByText('Taxable value')).not.toBeInTheDocument();
  });

  it('shows Order not found without an order id and asks nothing', async () => {
    renderAt('/dashboard/plan-payment/result');
    await flush();

    expect(screen.getByRole('heading', { name: 'Order not found' })).toBeInTheDocument();
    expect(getOrderResult).not.toHaveBeenCalled();
  });

  it('shows Order not found when the API has no such order for the shop', async () => {
    getOrderResult.mockRejectedValue(new ApiError('not found', { status: 404 }));
    renderAt('/dashboard/plan-payment/result?orderId=nope');
    await flush();

    expect(screen.getByRole('heading', { name: 'Order not found' })).toBeInTheDocument();
    await wait(10000);
    expect(getOrderResult).toHaveBeenCalledTimes(1);
  });

  it('keeps a loaded order and its Confirm payment when a later refresh fails', async () => {
    savePendingVerify({
      orderId: 'o1',
      razorpayPaymentId: 'pay_1',
      razorpayOrderId: 'order_rzp_1',
      razorpaySignature: 'sig',
    });
    getOrderResult
      .mockResolvedValueOnce(pending())
      .mockRejectedValue(new ApiError('server', { status: 503 }));
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();
    await wait(3000);
    await wait(50);

    expect(getOrderResult.mock.calls.length).toBeGreaterThan(1);
    expect(screen.queryByText('Could not load this order.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm payment' })).toBeInTheDocument();
  });

  it('stops offering Confirm once verify accepted the payment, even if the plan is not applied yet', async () => {
    savePendingVerify({
      orderId: 'o1',
      razorpayPaymentId: 'pay_1',
      razorpayOrderId: 'order_rzp_1',
      razorpaySignature: 'sig',
    });
    const needsSupport = result({
      status: 'FULFILMENT_FAILED',
      result: 'PROCESSING',
      polling: false,
      message: 'Payment received, but we could not apply it to your plan yet. Contact support.',
      validTill: null,
    });
    getOrderResult.mockResolvedValueOnce(pending()).mockResolvedValue(needsSupport);
    verifyPayment.mockResolvedValue({
      success: false,
      orderId: 'o1',
      phase: 'PROCESSING',
      plan: null,
    });
    renderAt('/dashboard/plan-payment/result?orderId=o1');
    await flush();

    await click('Confirm payment');
    await wait(50);

    expect(readPendingVerify('o1')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirm payment' })).not.toBeInTheDocument();
    expect(screen.getByText(/Contact support/)).toBeInTheDocument();
  });
});
