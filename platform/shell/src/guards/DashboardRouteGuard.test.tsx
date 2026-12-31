// Feature: worker-app, R2.1, R2.2: a WORKER login is taken straight to My HR; with no shop or
// no linked employee it sees the "not part of a shop yet" page and nothing else.
import { act, render, screen, waitFor } from '@testing-library/react';
import { Outlet, RouterProvider, createMemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShopAccess } from '@inventory-platform/access';
import { apiClient } from '@inventory-platform/api-client';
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
  return renderAtWithContainer(path).router;
}

function renderAtWithContainer(path: string, onMove?: (pathname: string) => void) {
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
  // Before the first render: the guard already moves in its first effects.
  if (onMove) router.subscribe((s) => onMove(s.location.pathname));
  const { container } = render(<RouterProvider router={router} />);
  return { container, router };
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
    /** Ends the plan status request, its answer already recorded. */
    planEnds: () => settle('plan'),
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

describe('DashboardRouteGuard for an expired shop', () => {
  /** Opens `path` in an expired shop and counts the moves the guard makes. */
  async function openExpired(verticalId: string, path: string, paymentPlan: boolean) {
    signIn('CASHIER', SHOP);
    planLoaded(verticalId, SHOP, true);
    const a = access('CASHIER', null);
    accessLoaded({ ...a, modules: { ...a.modules, paymentPlan } });
    const moves: string[] = [];
    renderAtWithContainer(path, (pathname) => {
      moves.push(pathname);
      // Ends an endless redirect, so it fails the test instead of hanging it.
      if (moves.length > 20) usePlanStatusStore.setState({ expiredByShopId: {} });
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    return moves;
  }

  it.each([
    ['medical', '/dashboard/scan-sell'],
    ['medical', '/dashboard/taxes'],
    ['hr', '/dashboard/hr/attendance'],
    ['hr', '/dashboard/scan-sell'],
  ])('rests on Shops with no Payment access (%s, %s)', async (verticalId, path) => {
    const moves = await openExpired(verticalId, path, false);
    expect(moves.at(-1)).toBe('/dashboard/shops');
    expect(moves.length).toBeLessThanOrEqual(3);
    expect(screen.getByText('dashboard at /dashboard/shops')).toBeInTheDocument();
  });

  it.each([
    ['medical', '/dashboard/taxes'],
    ['hr', '/dashboard/hr/attendance'],
  ])('lands on My Plan with Payment access (%s, %s)', async (verticalId, path) => {
    const moves = await openExpired(verticalId, path, true);
    expect(new Set(moves)).toEqual(new Set(['/dashboard/plan-status']));
    expect(screen.getByText('dashboard at /dashboard/plan-status')).toBeInTheDocument();
  });
});

describe('DashboardRouteGuard when the plan status fails', () => {
  it('keeps the open page mounted while a refresh runs', async () => {
    const w = pendingRequests();
    renderAt('/dashboard/plan-payment/result');
    await w.planFails();
    await w.schema('medical');
    const open = page();
    expect(open).toBeInTheDocument();
    act(() => usePlanStatusStore.setState({ loading: true, error: null }));
    expect(loader()).not.toBeInTheDocument();
    expect(page()).toBe(open);
  });

  it('shows a worker the loader, never a blank page, until My HR opens', async () => {
    const w = pendingRequests();
    signIn('WORKER', SHOP);
    const { container, router } = renderAtWithContainer('/dashboard');
    expect(loader()).toBeInTheDocument();
    await act(async () => useShopAccessStore.setState({ byShopId: {}, loading: true }));
    expect(loader()).toBeInTheDocument();
    expect(container).not.toBeEmptyDOMElement();
    await w.access(access('WORKER', 'emp-1'));
    expect(router.state.location.pathname).toBe('/dashboard/hr/me');
    expect(screen.getByText('dashboard at /dashboard/hr/me')).toBeInTheDocument();
  });

  it('shows a worker the loader while My HR is still downloading', () => {
    signIn('WORKER', SHOP);
    accessLoaded(access('WORKER', 'emp-1'));
    usePlanStatusStore.setState({ loading: true });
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
            { path: 'hr/me', loader: () => new Promise(() => undefined), element: <Probe /> },
          ],
        },
      ],
      { initialEntries: ['/dashboard'] },
    );
    render(<RouterProvider router={router} />);
    expect(loader()).toBeInTheDocument();
    expect(page()).not.toBeInTheDocument();
  });

  it('falls back to the schema when the API answers for another shop', async () => {
    const w = pendingRequests();
    const { fetchPlanStatus } = usePlanStatusStore.getInitialState();
    usePlanStatusStore.setState({ byShopId: {}, fetchPlanStatus });
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { shopId: 'shop-2', verticalId: 'medical', planExpired: true },
    });
    const router = renderAt('/dashboard/scan-sell');
    await w.access(hrStaff(['VIEW_ATTENDANCE']));
    expect(apiClient.get).toHaveBeenCalledWith('/plans/shop/status');
    expect(loader()).toBeInTheDocument();
    await w.schema('hr');
    expect(await screen.findByText('dashboard at /dashboard/hr/attendance')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard/hr/attendance');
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

describe('DashboardRouteGuard when an expired shop renews', () => {
  const OTHER = 'shop-2';
  const asked = () => ({
    access: vi.mocked(useShopAccessStore.getState().fetchAccess).mock.calls.length,
    schema: vi.mocked(useVerticalSchemaStore.getState().fetchShopSchema).mock.calls.length,
  });
  const switchTo = (shopId: string) =>
    act(async () => useAuthStore.setState((s) => ({ user: { ...s.user, shopId } } as never)));
  /** An expired shop on the payment result page; its access and schema were refused. */
  async function openExpired(verticalId: string) {
    const w = pendingRequests();
    const router = renderAt('/dashboard/plan-payment/result');
    await w.accessFails();
    await w.schemaFails();
    act(() => planLoaded(verticalId, SHOP, true));
    await w.planEnds();
    return { w, router };
  }

  it('asks for access and schema again, once, and goes home to HR Attendance', async () => {
    const { w, router } = await openExpired('hr');
    expect(asked()).toEqual({ access: 1, schema: 1 });
    act(() => planLoaded('hr'));
    expect(asked()).toEqual({ access: 2, schema: 2 });
    expect(useShopAccessStore.getState().fetchAccess).toHaveBeenLastCalledWith({ force: true });
    expect(page()).toBeInTheDocument();

    // Leaving before access is back waits for it, not for Profile.
    const visited: string[] = [];
    router.subscribe((s) => visited.push(s.location.pathname));
    await act(() => router.navigate('/dashboard'));
    expect(loader()).toBeInTheDocument();
    await w.access(hrStaff(['VIEW_ATTENDANCE']));
    expect(await screen.findByText('dashboard at /dashboard/hr/attendance')).toBeInTheDocument();
    expect(visited).not.toContain('/dashboard/profile');

    act(() => planLoaded('hr'));
    expect(asked()).toEqual({ access: 2, schema: 2 });
  });

  it('asks nothing more for a shop that never expired', async () => {
    const w = pendingRequests();
    renderAt('/dashboard/scan-sell');
    await w.access(hrStaff([]));
    await w.schema('medical');
    await w.plan('medical');
    act(() => planLoaded('medical'));
    expect(asked()).toEqual({ access: 1, schema: 1 });
  });

  it('asks once for a live shop opened after an expired one, and once on the way back', async () => {
    const { w } = await openExpired('medical');
    await switchTo(OTHER);
    await w.plan('medical', OTHER);
    expect(asked()).toEqual({ access: 2, schema: 2 });
    // Renewed on another device meanwhile: the visit's own requests are enough.
    await switchTo(SHOP);
    await w.plan('medical', SHOP);
    expect(asked()).toEqual({ access: 3, schema: 3 });
  });
});
