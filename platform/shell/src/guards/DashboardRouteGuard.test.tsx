// Feature: worker-app, R2.1, R2.2: a WORKER login is taken straight to My HR; with no shop or
// no linked employee it sees the "not part of a shop yet" page and nothing else.
import { act, render, screen, waitFor } from '@testing-library/react';
import { Outlet, RouterProvider, createMemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShopAccess } from '@inventory-platform/access';
import { Text } from '@inventory-platform/ui-kit';
import {
  useAuthStore,
  usePlanStatusStore,
  useShopAccessStore,
  useVerticalSchemaStore,
} from '@inventory-platform/session';
import { NOT_IN_SHOP_MESSAGE } from '../lib/NotInShopPage';
import { DashboardRouteGuard } from './DashboardRouteGuard';

vi.mock('@inventory-platform/api-client', () => ({
  apiClient: {
    setToken: vi.fn(),
    setShopId: vi.fn(),
    getShopId: vi.fn(() => 'shop-1'),
    setPlanExpiredHandler: vi.fn(),
    setUnauthorizedHandler: vi.fn(),
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const SHOP = 'shop-1';

function access(role: string, employeeId: string | null): ShopAccess {
  return {
    role,
    relationship: 'INVITED',
    owner: false,
    canManageAccess: false,
    productSearch: {
      canView: true,
      canEdit: false,
      editMode: 'FULL_EDIT',
      canEditAll: false,
      editableFields: [],
    },
    stockCorrection: { canCreate: false, canApprove: false },
    modules: {
      accounting: false,
      analytics: false,
      mis: false,
      taxes: false,
      stockCorrection: false,
      marketing: false,
      paymentPlan: false,
      productSearchEdit: false,
      rateRulesEdit: false,
      hr: role !== 'WORKER',
    },
    team: {
      manageInvitations: false,
      manageJoinRequests: false,
      manageShopUsers: false,
      viewMyInvitations: true,
    },
    hr: { permissions: [], employeeId },
  };
}

function signIn(role: string, shopId: string | null) {
  useAuthStore.setState({
    user: { userId: 'u1', role, shopId },
    token: 'tok',
    isAuthenticated: true,
    isLoading: false,
    fetchCurrentUser: vi.fn(async () => undefined),
  } as never);
  usePlanStatusStore.setState({
    byShopId: {},
    loading: false,
    fetchPlanStatus: vi.fn(async () => null),
  } as never);
  useVerticalSchemaStore.setState({ fetchShopSchema: vi.fn(async () => null) } as never);
}

function accessLoaded(a: ShopAccess | null, error: string | null = null) {
  useShopAccessStore.setState({
    byShopId: a ? { [SHOP]: a } : {},
    loading: false,
    error,
    fetchAccess: vi.fn(async () => a),
  } as never);
}

/** Every shop and page the dashboard has rendered, also for a single frame. */
const rendered: string[] = [];

function Probe() {
  const location = useLocation();
  rendered.push(`${useAuthStore.getState().user?.shopId} ${location.pathname}`);
  return <Text>dashboard at {location.pathname}</Text>;
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/dashboard',
        element: (
          <DashboardRouteGuard>
            <Outlet />
          </DashboardRouteGuard>
        ),
        children: [
          { index: true, element: <Probe /> },
          { path: '*', element: <Probe /> },
        ],
      },
      { path: '/login', element: <Text>login page</Text> },
      { path: '/shop-selection', element: <Text>shop selection</Text> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('DashboardRouteGuard for a WORKER login', () => {
  beforeEach(() => {
    useShopAccessStore.setState({ byShopId: {}, loading: false, error: null });
  });

  it('sends a linked worker from the dashboard home straight to My HR', async () => {
    signIn('WORKER', SHOP);
    accessLoaded(access('WORKER', 'emp-1'));
    const router = renderAt('/dashboard');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/hr/me'));
    expect(await screen.findByText('dashboard at /dashboard/hr/me')).toBeInTheDocument();
    expect(screen.queryByText(NOT_IN_SHOP_MESSAGE)).not.toBeInTheDocument();
  });

  it('sends a worker who typed a staff URL to My HR', async () => {
    signIn('WORKER', SHOP);
    accessLoaded(access('WORKER', 'emp-1'));
    const router = renderAt('/dashboard/hr/employees');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/hr/me'));
    expect(screen.queryByText('dashboard at /dashboard/hr/employees')).not.toBeInTheDocument();
  });

  it('shows the not-in-shop page, and nothing else, when the worker has no linked employee', async () => {
    signIn('WORKER', SHOP);
    accessLoaded(access('WORKER', null));
    renderAt('/dashboard/hr/me');
    expect(await screen.findByText(NOT_IN_SHOP_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(/dashboard at/)).not.toBeInTheDocument();
  });

  it('shows the not-in-shop page when the worker has no shop, instead of shop selection', async () => {
    signIn('WORKER', null);
    accessLoaded(null);
    const router = renderAt('/dashboard');
    expect(await screen.findByText(NOT_IN_SHOP_MESSAGE)).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/hr/me'));
    expect(screen.queryByText('shop selection')).not.toBeInTheDocument();
  });

  it('shows the not-in-shop page when /shops/me/access failed', async () => {
    signIn('WORKER', SHOP);
    accessLoaded(null, 'Failed to load shop access');
    renderAt('/dashboard/hr/me');
    expect(await screen.findByText(NOT_IN_SHOP_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(/dashboard at/)).not.toBeInTheDocument();
  });
});

describe('DashboardRouteGuard for staff logins (unchanged)', () => {
  it('still sends a staff login with no shop to shop selection', async () => {
    signIn('MANAGER', null);
    accessLoaded(null);
    const router = renderAt('/dashboard');
    await waitFor(() => expect(router.state.location.pathname).toBe('/shop-selection'));
    expect(screen.queryByText(NOT_IN_SHOP_MESSAGE)).not.toBeInTheDocument();
  });

  it('renders the dashboard for a staff login on an allowed page', async () => {
    signIn('MANAGER', SHOP);
    accessLoaded(access('MANAGER', null));
    const router = renderAt('/dashboard/products');
    expect(await screen.findByText('dashboard at /dashboard/products')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard/products');
  });
});

type Answer<T> = (value: T) => void;

/** One HR-shop test world: every bootstrap request stays open until the test answers it. */
function pendingRequests(shopId = SHOP) {
  const answers: Record<string, Array<Answer<void>>> = { plan: [], schema: [], access: [] };
  const open = (key: string) =>
    vi.fn(() => new Promise<null>((resolve) => answers[key].push(() => resolve(null))));
  signIn('OWNER', shopId);
  usePlanStatusStore.setState({ expiredByShopId: {}, fetchPlanStatus: open('plan') } as never);
  useVerticalSchemaStore.setState({
    shopSchemaByKey: {},
    fetchShopSchema: open('schema'),
  } as never);
  useShopAccessStore.setState({
    byShopId: {},
    loading: false,
    error: null,
    fetchAccess: open('access'),
  } as never);
  /** Ends the nth request of a kind, after recording its answer (if it had one). */
  const settle = async (key: string, record?: () => void, nth = answers[key].length - 1) => {
    await act(async () => {
      record?.();
      answers[key][nth]();
    });
  };
  return {
    plan: (verticalId: string | undefined, forShop = shopId, nth?: number) =>
      settle('plan', () => planLoaded(verticalId, forShop), nth),
    planFails: (nth?: number) =>
      settle('plan', () => usePlanStatusStore.setState({ error: 'offline' }), nth),
    schema: (verticalId: string, forShop = shopId) =>
      settle('schema', () =>
        useVerticalSchemaStore.setState((s) => ({
          shopSchemaByKey: {
            ...s.shopSchemaByKey,
            [`shop:${forShop}:regular`]: { verticalId } as never,
          },
        })),
      ),
    schemaFails: () => settle('schema'),
    access: (a: ShopAccess, forShop = shopId) =>
      settle('access', () =>
        useShopAccessStore.setState((s) => ({ byShopId: { ...s.byShopId, [forShop]: a } })),
      ),
    accessFails: () =>
      settle('access', () => useShopAccessStore.setState({ error: 'Failed to load shop access' })),
  };
}

function planLoaded(verticalId: string | undefined, shopId = SHOP, planExpired = false) {
  usePlanStatusStore.setState((s) => ({
    byShopId: { ...s.byShopId, [shopId]: { shopId, planExpired, verticalId } as never },
    expiredByShopId: { ...s.expiredByShopId, [shopId]: planExpired },
  }));
}

/** Staff access with these HR permissions; every other page the guard asks about is allowed. */
function hrStaff(permissions: string[]): ShopAccess {
  const a = access('OWNER', null);
  return {
    ...a,
    modules: { ...a.modules, taxes: true, paymentPlan: true },
    hr: { permissions, employeeId: null } as ShopAccess['hr'],
  };
}

const loader = () => screen.queryByText('Loading…');
const page = () => screen.queryByText(/dashboard at/);

describe('DashboardRouteGuard for an HR-only shop', () => {
  it('shows the loader on the first render, before any request has started', () => {
    pendingRequests();
    const seen: boolean[] = [];
    usePlanStatusStore.setState({
      fetchPlanStatus: vi.fn(() => {
        seen.push(loader() !== null && page() === null);
        return new Promise<null>(() => undefined);
      }),
    } as never);
    renderAt('/dashboard');
    expect(seen).toEqual([true]);
    expect(page()).not.toBeInTheDocument();
  });

  it('waits for the plan status, also when the shop schema answers first', async () => {
    const w = pendingRequests();
    renderAt('/dashboard/hr/attendance');
    await w.schema('hr');
    await w.access(hrStaff(['VIEW_ATTENDANCE']));
    expect(loader()).toBeInTheDocument();
    expect(page()).not.toBeInTheDocument();
    await w.plan('hr');
    expect(screen.getByText('dashboard at /dashboard/hr/attendance')).toBeInTheDocument();
  });

  it.each(['/dashboard', '/dashboard/scan-sell', '/dashboard/taxes', '/dashboard/new-module'])(
    'sends %s to the HR home without showing it',
    async (path) => {
      const w = pendingRequests();
      const router = renderAt(path);
      const visited: string[] = [];
      router.subscribe((s) => visited.push(s.location.pathname));
      await w.plan('hr');
      expect(loader()).toBeInTheDocument();
      expect(page()).not.toBeInTheDocument();
      await w.access(hrStaff(['VIEW_ATTENDANCE']));
      expect(await screen.findByText('dashboard at /dashboard/hr/attendance')).toBeInTheDocument();
      expect(new Set(visited)).toEqual(new Set(['/dashboard/hr/attendance']));
    },
  );

  it('sends a page the login may not open to a page it may, with no loop', async () => {
    const w = pendingRequests();
    const denied = access('CASHIER', null); // no taxes, no HR permission
    const router = renderAt('/dashboard/taxes');
    const moves: string[] = [];
    router.subscribe((s) => moves.push(s.location.pathname));
    await w.plan('hr');
    await w.access(denied);
    expect(await screen.findByText('dashboard at /dashboard/profile')).toBeInTheDocument();
    expect(moves.length).toBeLessThanOrEqual(2);

    await act(() => router.navigate('/dashboard/hr/payroll'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/profile'));
  });

  it('goes to Profile when shop access cannot be loaded', async () => {
    const w = pendingRequests();
    renderAt('/dashboard');
    await w.plan('hr');
    await w.accessFails();
    expect(await screen.findByText('dashboard at /dashboard/profile')).toBeInTheDocument();
  });

  it('uses the shop schema when the plan status fails', async () => {
    const w = pendingRequests();
    renderAt('/dashboard/scan-sell');
    await w.access(hrStaff(['VIEW_ATTENDANCE']));
    await w.planFails();
    expect(loader()).toBeInTheDocument();
    await w.schema('hr');
    expect(await screen.findByText('dashboard at /dashboard/hr/attendance')).toBeInTheDocument();
  });

  it('still sends an expired HR shop to My Plan', async () => {
    const w = pendingRequests();
    const router = renderAt('/dashboard/hr/attendance');
    await w.access(hrStaff(['VIEW_ATTENDANCE']));
    await w.plan('hr');
    act(() => planLoaded('hr', SHOP, true));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/plan-status'));
    await act(() => router.navigate('/dashboard/scan-sell'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/plan-status'));
  });

  it('keeps a worker login on My HR', async () => {
    signIn('WORKER', SHOP);
    planLoaded('hr');
    accessLoaded(access('WORKER', 'emp-1'));
    const router = renderAt('/dashboard');
    expect(await screen.findByText('dashboard at /dashboard/hr/me')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard/hr/me');
  });
});

describe('DashboardRouteGuard for every other shop', () => {
  it.each([['medical'], [undefined]])('opens the page asked for (vertical %s)', async (id) => {
    const w = pendingRequests();
    const router = renderAt('/dashboard/scan-sell');
    await w.plan(id);
    // Shop access is still on its way: only an HR shop's redirect needs it.
    expect(screen.getByText('dashboard at /dashboard/scan-sell')).toBeInTheDocument();
    await w.access(hrStaff([]));
    expect(router.state.location.pathname).toBe('/dashboard/scan-sell');
  });

  it('opens the page when plan status and shop schema both fail', async () => {
    const w = pendingRequests();
    renderAt('/dashboard/scan-sell');
    await w.planFails();
    await w.schemaFails();
    expect(screen.getByText('dashboard at /dashboard/scan-sell')).toBeInTheDocument();
  });

  it('shows no loader on a page change or a background refresh', async () => {
    const w = pendingRequests();
    const router = renderAt('/dashboard/scan-sell');
    await w.plan('medical');
    act(() => usePlanStatusStore.setState({ loading: true }));
    expect(loader()).not.toBeInTheDocument();
    await act(() => router.navigate('/dashboard/history'));
    expect(screen.getByText('dashboard at /dashboard/history')).toBeInTheDocument();
    expect(usePlanStatusStore.getState().fetchPlanStatus).toHaveBeenCalledTimes(1);
  });
});

describe('DashboardRouteGuard when the shop changes', () => {
  const OTHER = 'shop-2';
  /** As `switchActiveShop` does: loading, then the new shop in one step. */
  const switchTo = async (shopId: string) => {
    await act(async () => useAuthStore.setState({ isLoading: true }));
    await act(async () => {
      useAuthStore.setState((s) => ({ user: { ...s.user, shopId }, isLoading: false } as never));
    });
  };

  it('waits for the new shop, whatever the old one answers late', async () => {
    const w = pendingRequests();
    const router = renderAt('/dashboard/scan-sell');
    await switchTo(OTHER);
    await w.plan('medical', SHOP, 0);
    expect(loader()).toBeInTheDocument();
    expect(page()).not.toBeInTheDocument();
    await w.access(hrStaff(['VIEW_ATTENDANCE']), OTHER);
    await w.plan('hr', OTHER, 1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/hr/attendance'));
  });

  it("never renders a page for the new shop on the strength of the old shop's answers", async () => {
    const w = pendingRequests();
    renderAt('/dashboard/scan-sell');
    await w.planFails();
    await w.schemaFails();
    expect(page()).toBeInTheDocument();
    rendered.length = 0;
    await switchTo(OTHER);
    await w.access(hrStaff(['VIEW_ATTENDANCE']), OTHER);
    await w.plan('hr', OTHER);
    expect(await screen.findByText('dashboard at /dashboard/hr/attendance')).toBeInTheDocument();
    expect(rendered).not.toContain(`${OTHER} /dashboard/scan-sell`);
  });

  it("does not take the old shop's late failure for the new shop's", async () => {
    const w = pendingRequests();
    renderAt('/dashboard/scan-sell');
    await switchTo(OTHER);
    await w.planFails(0);
    await w.schemaFails();
    expect(loader()).toBeInTheDocument();
    await w.plan('medical', OTHER, 1);
    expect(page()).toBeInTheDocument();
  });

  it('waits again on the way back to a shop whose answers were cleared', async () => {
    const w = pendingRequests();
    renderAt('/dashboard/hr/attendance');
    await w.access(hrStaff(['VIEW_ATTENDANCE']));
    await w.plan('hr');
    expect(page()).toBeInTheDocument();
    act(() => usePlanStatusStore.setState({ byShopId: {} }));
    await switchTo(OTHER);
    await switchTo(SHOP);
    expect(loader()).toBeInTheDocument();
    expect(page()).not.toBeInTheDocument();
  });

  it('opens a normal shop fully after an HR shop', async () => {
    const w = pendingRequests();
    const router = renderAt('/dashboard/hr/attendance');
    await w.access(hrStaff(['VIEW_ATTENDANCE']));
    await w.plan('hr');
    await switchTo(OTHER);
    await w.plan('medical', OTHER);
    await act(() => router.navigate('/dashboard/scan-sell'));
    expect(screen.getByText('dashboard at /dashboard/scan-sell')).toBeInTheDocument();
  });
});
