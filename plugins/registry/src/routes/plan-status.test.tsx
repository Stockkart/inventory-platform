import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@inventory-platform/api-client';
import { useAuthStore, usePlanStatusStore } from '@inventory-platform/session';
import PlanStatusRoute from './plan-status';

// This jsdom has no Web Storage; the api client and My Plan read it.
vi.hoisted(() => {
  const empty = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  Object.defineProperty(globalThis, 'localStorage', { value: empty, configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: empty, configurable: true });
});

const SHOP = 'shop-1';
const get = vi.spyOn(apiClient, 'get');
const post = vi.spyOn(apiClient, 'post');
let staff: { id: string; name: string; code: string; status: string }[];
let planExpired: boolean;

function answer(path: string): unknown {
  if (path === '/hr/employees') {
    return {
      items: staff,
      page: { page: 0, size: 20, totalItems: staff.length, totalPages: 1 },
    };
  }
  if (path === '/plans/shop/status') {
    return { shopId: SHOP, planId: 'p', planExpiryDate: null, trial: false, planExpired };
  }
  if (path === '/plans/shop/entitlements') {
    return { features: [], userCount: 1, ocrUsed: 0, staffLimit: null, staffCount: staff.length };
  }
  return [];
}

const hrCalls = () =>
  [...get.mock.calls, ...post.mock.calls].map(([path]) => path).filter((p) => p.startsWith('/hr'));

function renderRoute(verticalId: string) {
  useAuthStore.setState({ user: { shopId: SHOP, userId: 'u1' } } as never);
  usePlanStatusStore.setState({ byShopId: { [SHOP]: { shopId: SHOP, verticalId } as never } });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={createMemoryRouter([{ path: '/', element: <PlanStatusRoute /> }])} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  planExpired = true;
  staff = [
    { id: 'e1', name: 'Ravi Kumar', code: 'EMP-1', status: 'ACTIVE' },
    { id: 'e2', name: 'Sita Devi', code: 'EMP-2', status: 'ACTIVE' },
  ];
  get.mockImplementation(async (path) => ({ data: answer(path) }));
  post.mockImplementation(async () => {
    const [left] = staff.splice(0, 1);
    return { data: { ...left, status: 'EXITED' } };
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  useAuthStore.setState({ user: null } as never);
  usePlanStatusStore.setState({ byShopId: {} });
});

describe('My Plan route', () => {
  it('lets an expired HR shop mark staff as left and shows the new count from the API', async () => {
    renderRoute('hr');
    expect(await screen.findByText('Staff counted for your plan: 2')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Mark as left: Ravi Kumar' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as left' }),
    );
    expect(await screen.findByText('Staff counted for your plan: 1')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Ravi Kumar')).not.toBeInTheDocument());
    expect(hrCalls().sort()).toEqual(['/hr/employees', '/hr/employees', '/hr/employees/e1/exit']);
  });

  it.each([
    ['an HR shop on a running plan', 'hr', false],
    ['an expired shop that is not HR', 'medical', true],
  ])('asks HR nothing for %s', async (_, verticalId, expired) => {
    planExpired = expired;
    renderRoute(verticalId);
    expect(await screen.findByText('Current plan')).toBeInTheDocument();
    expect(screen.queryByText('Mark staff as left')).not.toBeInTheDocument();
    expect(hrCalls()).toEqual([]);
  });
});
