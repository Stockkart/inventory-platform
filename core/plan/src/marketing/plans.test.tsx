import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore, usePlanStatusStore } from '@inventory-platform/session';
import { ThemeProvider } from '@inventory-platform/ui-kit';
import { Pricing } from '../ui';
import PlansPage from './plans';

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
  getActiveCampaign: vi.fn(),
}));
vi.mock('../api/plans.api', () => ({ plansApi: api }));

const GROWTH = { id: 'g', planName: 'Growth', code: 'GROWTH', arcPrice: 900, features: [] };

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/plans', element: <PlansPage /> },
      { path: '/pricing-part', element: <Pricing /> },
      { path: '*', element: null },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return router;
}

function signInToHrShop() {
  useAuthStore.setState({ user: { shopId: 'shop-1' }, isAuthenticated: true } as never);
  usePlanStatusStore.setState({
    byShopId: { 'shop-1': { shopId: 'shop-1', verticalId: 'hr' } as never },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  api.list.mockResolvedValue([GROWTH]);
  api.getActiveCampaign.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null, isAuthenticated: false } as never);
  usePlanStatusStore.setState({ byShopId: {} });
});

describe('public plans', () => {
  it('loads the public list for a visitor', async () => {
    renderAt('/plans');
    expect(await screen.findByRole('heading', { name: 'Growth' })).toBeInTheDocument();
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(api.listForShop).not.toHaveBeenCalled();
  });

  it('sends a signed-in HR shop to My Plan instead of showing ordinary plans', async () => {
    signInToHrShop();
    const router = renderAt('/plans');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/plan-status'));
    expect(api.list).not.toHaveBeenCalled();
  });

  it('leaves the landing page prices out for a signed-in HR shop', () => {
    signInToHrShop();
    renderAt('/pricing-part');
    expect(screen.queryByText('Simple, Transparent Pricing')).not.toBeInTheDocument();
    expect(api.list).not.toHaveBeenCalled();
  });
});
