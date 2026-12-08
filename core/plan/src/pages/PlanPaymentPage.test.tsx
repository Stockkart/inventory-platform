import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

const mutateAsync = vi.fn();

vi.mock('@inventory-platform/session', () => ({
  useAuthStore: () => ({ user: { shopId: 'shop-1' } }),
}));

// A legacy plan (no catalogue code) skips the quote, so the page needs only these hooks.
vi.mock('../queries/hooks', () => {
  const idle = () => ({ data: undefined, isLoading: false, isError: false, isFetching: false });
  return {
    usePlansQuery: () => ({ data: [{ id: 'plan-1', planName: 'Starter', arcPrice: 4999 }] }),
    usePlanQuery: idle,
    usePlanTransactionsQuery: () => ({ ...idle(), data: [], refetch: vi.fn() }),
    useShopPlanStatusQuery: idle,
    useAddOnsQuery: idle,
    useAddOnOptionsQuery: idle,
    usePlanQuoteQuery: idle,
    useCreatePlanCheckoutMutation: () => ({ mutateAsync }),
    useCancelPlanOrderMutation: () => ({ mutateAsync: vi.fn() }),
    useVerifyPlanPaymentMutation: () => ({ mutateAsync: vi.fn() }),
  };
});

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/plans/pay?planId=plan-1']}>
        <PlanPaymentPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function payButton() {
  return screen.getByRole('button', { name: /^Pay / });
}

describe('PlanPaymentPage no-refund agreement', () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    mutateAsync.mockRejectedValue(new Error('stop after checkout'));
  });

  it('keeps Pay disabled until the agreement is ticked', async () => {
    renderPage();
    expect(payButton()).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: /I agree to the/ }));
    expect(payButton()).toBeEnabled();
  });

  it('sends acceptedTerms with the checkout request', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('checkbox', { name: /I agree to the/ }));
    await userEvent.click(payButton());
    expect(mutateAsync).toHaveBeenCalledTimes(1);
    expect(mutateAsync.mock.calls[0][0].request).toMatchObject({
      planId: 'plan-1',
      acceptedTerms: true,
    });
  });
});
