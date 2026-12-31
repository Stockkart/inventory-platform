import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@inventory-platform/api-client';
import { EXTRA_STAFF_PAYMENT_PATH } from '@inventory-platform/contracts';
import { useAuthStore, usePlanStatusStore } from '@inventory-platform/session';
import type { AddOnResponse, QuoteRequest } from '@inventory-platform/plan/types';
import { PlanPaymentPage } from './PlanPaymentPage';

// This jsdom has no Web Storage; the api client reads localStorage on import and the page reads
// sessionStorage.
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

const api = vi.hoisted(() => ({
  list: vi.fn(),
  listForShop: vi.fn(),
  getById: vi.fn(),
  getShopStatus: vi.fn(),
  listTransactions: vi.fn(),
  listAddOns: vi.fn(),
  listAddOnOptions: vi.fn(),
  quote: vi.fn(),
  createCheckout: vi.fn(),
  cancelOrder: vi.fn(),
  verifyPayment: vi.fn(),
}));
vi.mock('../api/plans.api', () => ({ plansApi: api }));

const SHOP = 'shop-1';

/** Sign in to a shop of this business type, as the dashboard guard leaves the stores. */
function signIn(verticalId: string) {
  useAuthStore.setState({ user: { shopId: SHOP } } as never);
  usePlanStatusStore.setState({ byShopId: { [SHOP]: { shopId: SHOP, verticalId } as never } });
}

const LEGACY = { id: 'plan-1', planName: 'Starter', arcPrice: 4999 };
const GROWTH = { id: 'g', planName: 'Growth', code: 'GROWTH', arcPrice: 900 };
const HR_A = {
  id: 'hr-a',
  planName: 'HR Basic',
  code: 'HR_A',
  verticalId: 'hr',
  staffLimit: 3,
  arcPrice: 100,
};
const HR_B = { ...HR_A, id: 'hr-b', planName: 'HR Plus', code: 'HR_B' };

function staffAddOn(planCode: string, over: Partial<AddOnResponse> = {}): AddOnResponse {
  return {
    code: `STAFF_${planCode}`,
    name: 'Extra staff',
    description: null,
    price: 10,
    billingType: 'ANNUAL',
    grantType: 'STAFF',
    grantsFeature: null,
    grantsQuantity: 1,
    stackable: true,
    maxQuantity: null,
    displayOrder: null,
    verticalId: 'hr',
    planCode,
    eligible: true,
    ...over,
  };
}
const SEAT: AddOnResponse = {
  ...staffAddOn('X'),
  code: 'SEAT',
  name: 'Extra user',
  grantType: 'SEATS',
  verticalId: null,
  planCode: null,
};

function quoteOf(items: object[], over: object = {}) {
  return {
    items,
    subtotal: 0,
    discountTotal: 0,
    walletCredit: 0,
    grandTotal: 777,
    taxInclusive: true,
    ...over,
  };
}
const planLine = { type: 'PLAN', code: 'HR_A', name: 'HR Basic', quantity: 1, grossAmount: 100 };

const notCovered = (extraNeeded: number) =>
  new ApiError(`You have 8 staff. Add ${extraNeeded} extra staff, or mark some as left.`, {
    status: 409,
    code: 'STAFF_NOT_COVERED',
    details: { counted: 8, needed: 8, included: 3, extraNeeded },
  });

function renderPage(search = 'planId=plan-1') {
  const router = createMemoryRouter([{ path: '*', element: <PlanPaymentPage /> }], {
    initialEntries: [`/dashboard/plan-payment?${search}`],
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const payButton = () => screen.findByRole('button', { name: /^Pay / });
const agree = async () =>
  userEvent.click(await screen.findByRole('checkbox', { name: /I agree to the/ }));

beforeEach(() => {
  vi.clearAllMocks();
  signIn('medical');
  api.list.mockResolvedValue([LEGACY]);
  api.listForShop.mockResolvedValue([LEGACY]);
  api.getById.mockRejectedValue(new ApiError('Not found', { status: 404 }));
  api.listTransactions.mockResolvedValue([]);
  api.listAddOns.mockResolvedValue([]);
  api.listAddOnOptions.mockResolvedValue([]);
  api.quote.mockResolvedValue(quoteOf([planLine]));
  api.createCheckout.mockRejectedValue(new Error('stop after checkout'));
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null } as never);
  usePlanStatusStore.setState({ byShopId: {} });
});

describe('PlanPaymentPage no-refund agreement', () => {
  it('keeps Pay disabled until the agreement is ticked', async () => {
    renderPage();
    expect(await payButton()).toBeDisabled();
    await agree();
    expect(await payButton()).toBeEnabled();
  });

  it('sends acceptedTerms with the checkout request', async () => {
    renderPage();
    await agree();
    await userEvent.click(await payButton());
    expect(api.createCheckout).toHaveBeenCalledTimes(1);
    expect(api.createCheckout.mock.calls[0][0].request).toMatchObject({
      planId: 'plan-1',
      acceptedTerms: true,
    });
  });
});

describe('PlanPaymentPage for an HR shop', () => {
  beforeEach(() => {
    signIn('hr');
    api.listForShop.mockResolvedValue([HR_A, HR_B]);
    api.listAddOns.mockImplementation(async (code: string) => [staffAddOn(code)]);
  });

  it('offers the extra staff the API asks for, sets the stepper to it, and pays for it', async () => {
    api.quote.mockImplementation(async (request: QuoteRequest) => {
      if ((request.addOns?.[0]?.quantity ?? 0) < 5) throw notCovered(5);
      return quoteOf([
        planLine,
        { type: 'ADDON', code: 'STAFF_HR_A', name: 'Extra staff', quantity: 5, grossAmount: 50 },
      ]);
    });
    renderPage('planId=hr-a');

    expect(await screen.findByText(/^You have 8 staff\./)).toBeInTheDocument();
    // Two are already chosen: the number asked for is the total, not two more on top.
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Extra staff' }));
    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(screen.getByLabelText('Extra staff quantity')).toHaveValue(2);
    const add = await screen.findByRole('button', { name: 'Add 5 extra staff' });
    // Asking again gives the same answer.
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    await userEvent.click(add);
    expect(screen.getByLabelText('Extra staff quantity')).toHaveValue(5);

    await agree();
    await userEvent.click(await screen.findByRole('button', { name: 'Pay ₹777.00' }));
    const cart = {
      planCode: 'HR_A',
      durationMonths: 12,
      addOns: [{ code: 'STAFF_HR_A', quantity: 5 }],
    };
    expect(api.quote).toHaveBeenLastCalledWith(cart);
    expect(api.createCheckout.mock.calls[0][0].request).toEqual({ ...cart, acceptedTerms: true });
    expect(screen.queryByRole('button', { name: 'Add 5 extra staff' })).not.toBeInTheDocument();
  });

  it('shows only the message when the catalogue cannot sell that many', async () => {
    api.listAddOns.mockResolvedValue([staffAddOn('HR_A', { maxQuantity: 4 })]);
    api.quote.mockRejectedValue(notCovered(5));
    renderPage('planId=hr-a');
    expect(await screen.findByText(/^You have 8 staff\./)).toBeInTheDocument();
    await screen.findByRole('checkbox', { name: 'Extra staff' });
    expect(screen.queryByRole('button', { name: 'Add 5 extra staff' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('asks for the price again when checkout finds staff not covered, and offers them', async () => {
    renderPage('planId=hr-a');
    await agree();
    api.quote.mockRejectedValue(notCovered(1));
    api.createCheckout.mockRejectedValue(notCovered(1));
    await userEvent.click(await payButton());
    expect(await screen.findByRole('button', { name: 'Add 1 extra staff' })).toBeInTheDocument();
    expect(screen.getAllByText(/^You have 8 staff\./)).toHaveLength(1);
  });

  it("drops the other plan's extra staff when the plan changes, without a refused quote", async () => {
    const router = renderPage('planId=hr-a');
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Extra staff' }));
    await waitFor(() =>
      expect(api.quote).toHaveBeenLastCalledWith(
        expect.objectContaining({ addOns: [{ code: 'STAFF_HR_A', quantity: 1 }] }),
      ),
    );
    await act(() => router.navigate('/dashboard/plan-payment?planId=hr-b'));
    await waitFor(() =>
      expect(api.quote).toHaveBeenLastCalledWith({ planCode: 'HR_B', durationMonths: 12 }),
    );
    expect(await screen.findByRole('checkbox', { name: 'Extra staff' })).not.toBeChecked();
    expect(api.quote.mock.calls.filter(([r]) => r.planCode === 'HR_B')).toHaveLength(1);
  });

  it('buys only extra staff from the "Buy extra staff" link, with the years the API charges', async () => {
    api.getShopStatus.mockResolvedValue({ canBuyAddOnsAlone: true, plan: HR_A });
    api.listAddOnOptions.mockResolvedValue([staffAddOn('HR_B'), staffAddOn('HR_A')]);
    api.quote.mockResolvedValue(
      quoteOf(
        [
          {
            type: 'ADDON',
            code: 'STAFF_HR_A',
            name: 'Extra staff',
            quantity: 1,
            years: 2,
            unitPrice: 10,
            grossAmount: 20,
          },
        ],
        { addOnOnly: true, grandTotal: 20 },
      ),
    );
    renderPage(EXTRA_STAFF_PAYMENT_PATH.split('?')[1]);

    expect(await screen.findByText(/1 staff x 2 years/)).toBeInTheDocument();
    const cart = { addOns: [{ code: 'STAFF_HR_A', quantity: 1 }] };
    expect(api.quote.mock.calls).toEqual([[cart]]);
    expect(screen.getAllByText('₹20.00')).toHaveLength(2);
    expect(screen.getAllByRole('checkbox', { name: 'Extra staff' })).toHaveLength(1);
    await agree();
    await userEvent.click(await screen.findByRole('button', { name: 'Pay ₹20.00' }));
    expect(api.createCheckout.mock.calls[0][0].request).toEqual({ ...cart, acceptedTerms: true });
  });

  it('does not sell an ordinary plan named in the link', async () => {
    api.getById.mockResolvedValue(GROWTH);
    renderPage('planId=g');
    await waitFor(() => expect(api.getById).toHaveBeenCalledWith('g'));
    expect(await screen.findByRole('button', { name: 'Go to Plan' })).toBeInTheDocument();
    expect(screen.queryByText('Growth')).not.toBeInTheDocument();
    expect(api.quote).not.toHaveBeenCalled();
  });
});

describe('PlanPaymentPage for a shop that is not HR', () => {
  it('never offers extra staff, even one an admin tied to its own plan', async () => {
    api.listForShop.mockResolvedValue([GROWTH]);
    api.listAddOns.mockResolvedValue([SEAT, staffAddOn('GROWTH', { verticalId: null })]);
    renderPage('planId=g');
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Extra user' }));
    expect(screen.queryByRole('checkbox', { name: 'Extra staff' })).not.toBeInTheDocument();
    await agree();
    await userEvent.click(await payButton());
    // The plan came with the shop's list: no request for it on its own.
    expect(api.getById).not.toHaveBeenCalled();
    const cart = {
      planCode: 'GROWTH',
      durationMonths: 12,
      addOns: [{ code: 'SEAT', quantity: 1 }],
    };
    expect(api.quote).toHaveBeenLastCalledWith(cart);
    expect(api.createCheckout.mock.calls[0][0].request).toEqual({ ...cart, acceptedTerms: true });
  });

  it('loads a plan that is not in the list by its id', async () => {
    api.getById.mockResolvedValue(GROWTH);
    renderPage('planId=g');
    expect(await screen.findByRole('heading', { name: 'Growth' })).toBeInTheDocument();
    expect(api.getById).toHaveBeenCalledWith('g');
  });

  it('still loads the plan by its id when the list fails', async () => {
    api.listForShop.mockRejectedValue(new ApiError('Busy', { status: 503 }));
    api.getById.mockResolvedValue(GROWTH);
    renderPage('planId=g');
    expect(await screen.findByRole('heading', { name: 'Growth' })).toBeInTheDocument();
  });

  it('keeps Try again for any other pricing error', async () => {
    api.listForShop.mockResolvedValue([GROWTH]);
    api.quote.mockRejectedValue(new ApiError('Busy', { status: 503 }));
    renderPage('planId=g');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('does not sell an HR plan named in the link', async () => {
    api.getById.mockResolvedValue(HR_A);
    renderPage('planId=hr-a');
    await waitFor(() => expect(api.getById).toHaveBeenCalledWith('hr-a'));
    expect(await screen.findByRole('button', { name: 'Go to Plan' })).toBeInTheDocument();
    expect(screen.queryByText('HR Basic')).not.toBeInTheDocument();
  });
});
