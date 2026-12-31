// What an HR-only shop does and does not see in the dashboard frame.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShopAccess } from '@inventory-platform/access';
import type { DashboardMenuGroup } from '@inventory-platform/routing';
import {
  useAuthStore,
  usePlanStatusStore,
  usePrintPromptStore,
  useShopAccessStore,
  useShopCapabilitiesStore,
  useVerticalSchemaStore,
} from '@inventory-platform/session';
import { DashboardRouteGuard } from '../guards/DashboardRouteGuard';
import { DashboardLayout } from './DashboardLayout';
import { ThemeProvider } from './ThemeProvider';

const bell = vi.hoisted(() => ({ clearAll: vi.fn(), clearDomain: vi.fn(), preload: vi.fn() }));
vi.mock('./useNotifications', () => {
  const row = { message: '', createdAt: '2026-01-01T00:00:00Z', read: false };
  const notifications = [
    { ...row, id: 'n1', type: 'INVENTORY_LOW', title: 'Low Stock Alert' },
    { ...row, id: 'n2', type: 'REMINDER_DUE', title: 'Expiry Reminder' },
  ];
  return {
    useNotifications: () => ({
      notifications,
      unreadCount: 2,
      markAsRead: vi.fn(),
      clearAll: bell.clearAll,
    }),
  };
});
vi.mock('./RouteChunkPreloader', () => ({
  RouteChunkPreloader: ({ navPaths }: { navPaths: readonly string[] }) => {
    bell.preload(navPaths);
    return null;
  },
}));

const SHOP = 'shop-1';
const HR_ROWS = {
  items: [
    {
      id: 'h1',
      title: 'Leave request',
      message: '',
      createdAt: '2026-01-02T00:00:00Z',
      read: false,
      path: '/dashboard/hr/leave',
    },
  ],
  markRead: vi.fn(),
  clearAll: bell.clearDomain,
};
const useHrRows = () => HR_ROWS;

const MENU: DashboardMenuGroup[] = [
  {
    id: 'products',
    label: 'Products & Sales',
    icon: 'package',
    items: [{ path: '/dashboard/scan-sell', label: 'Scan and Sell', icon: 'smartphone' }],
  },
  {
    id: 'hr',
    label: 'HR',
    icon: 'users',
    items: [{ path: '/dashboard/hr/leave', label: 'Leave', icon: 'inbox' }],
  },
];

/** `verticalId` null = neither plan status nor schema has answered yet. */
function renderShop(verticalId: string | null, role = 'OWNER') {
  useAuthStore.setState({
    user: { userId: 'u1', role, shopId: SHOP },
    isAuthenticated: true,
    isLoading: false,
  } as never);
  usePlanStatusStore.setState({
    byShopId: verticalId === null ? {} : { [SHOP]: { shopId: SHOP, verticalId } as never },
  });
  useShopAccessStore.setState({
    byShopId: {
      [SHOP]: {
        role: 'OWNER',
        modules: {},
        team: {},
        hr: { permissions: ['VIEW_ATTENDANCE'], employeeId: null },
      } as unknown as ShopAccess,
    },
    fetchAccess: vi.fn(async () => null),
  });
  useShopCapabilitiesStore.setState({ fetchCapabilities: vi.fn(async () => null) });
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <DashboardLayout baseMenuGroups={MENU} useDomainNotifications={useHrRows}>
            page
          </DashboardLayout>
        ),
      },
    ],
    { initialEntries: ['/dashboard/hr/leave'] },
  );
  render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  return router;
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn(); // not in jsdom
  // jsdom has no matchMedia: a desktop-width window.
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  localStorage.setItem(
    'dashboardFavoritePageShortcuts',
    JSON.stringify([
      {
        id: 'f1',
        path: '/dashboard/scan-sell',
        label: 'Scan and Sell',
        binding: { kind: 'fn', fn: 'F2' },
      },
    ]),
  );
  usePrintPromptStore.setState({ question: { type: 'bill', reason: 'not-chosen' } });
});

describe('DashboardLayout of an HR-only shop', () => {
  it('leaves selling out of the menu, preloading, palette and favourite keys', async () => {
    const router = renderShop('hr');
    expect(screen.queryByText('Products & Sales')).not.toBeInTheDocument();
    expect(bell.preload).toHaveBeenLastCalledWith(['/dashboard/hr/leave']);
    await userEvent.keyboard('{F2}');
    expect(router.state.location.pathname).toBe('/dashboard/hr/leave');
    await userEvent.keyboard('/');
    expect(document.getElementById('command-palette-input')).toBeInTheDocument();
    expect(screen.queryByText('Scan and Sell')).not.toBeInTheDocument();
  });

  it('shows only HR rows in the bell and leaves other shops’ stored rows alone', async () => {
    renderShop('hr');
    expect(screen.getByLabelText('1 unread notifications')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('Leave request')).toBeInTheDocument();
    expect(screen.queryByText('Low Stock Alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Expiry Reminder')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(bell.clearDomain).toHaveBeenCalled();
    expect(bell.clearAll).not.toHaveBeenCalled();
  });

  it('never asks for a printer, and its key list has no selling key', async () => {
    renderShop('hr');
    expect(screen.queryByText(/Which printer for/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(screen.getByText('Toggle sidebar')).toBeInTheDocument();
    expect(screen.queryByText(/Scan & Sell:/)).not.toBeInTheDocument();
  });
});

describe('editing favourite keys in an HR-only shop', () => {
  const savedPaths = () =>
    JSON.parse(localStorage.getItem('dashboardFavoritePageShortcuts') ?? '[]').map(
      (f: { path: string; binding: { fn: string } }) => `${f.path} ${f.binding.fn}`,
    );
  const assign = async (key: string) => {
    await userEvent.click(screen.getByRole('button', { name: 'Assign shortcut' }));
    await userEvent.keyboard(`{${key}}`);
  };

  it('keeps the favourites of the user’s other shops on add and remove', async () => {
    renderShop('hr');
    await userEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    await assign('F8');
    expect(savedPaths()).toEqual(['/dashboard/hr/leave F8', '/dashboard/scan-sell F2']);
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(savedPaths()).toEqual(['/dashboard/scan-sell F2']);
  });

  it('gives a key to the new page only', async () => {
    renderShop('hr');
    await userEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    await assign('F2');
    expect(savedPaths()).toEqual(['/dashboard/hr/leave F2']);
  });
});

describe('DashboardLayout of any other shop', () => {
  it('keeps selling, stock rows, favourites and the printer question', async () => {
    const router = renderShop('medical');
    expect(bell.preload).toHaveBeenLastCalledWith(['/dashboard/scan-sell', '/dashboard/hr/leave']);
    expect(screen.getByText('Products & Sales')).toBeInTheDocument();
    expect(screen.getByLabelText('3 unread notifications')).toBeInTheDocument();
    expect(screen.getByText(/Which printer for/)).toBeInTheDocument();
    await userEvent.keyboard('{F2}');
    expect(router.state.location.pathname).toBe('/dashboard/scan-sell');
  });
});

describe('DashboardLayout of a worker login', () => {
  it('holds the stock and reminder rows until the shop type is known', async () => {
    renderShop(null, 'WORKER');
    expect(screen.getByText('page')).toBeInTheDocument();
    expect(screen.getByLabelText('1 unread notifications')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.queryByText('Low Stock Alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Expiry Reminder')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(bell.clearAll).not.toHaveBeenCalled();

    act(() =>
      usePlanStatusStore.setState({
        byShopId: { [SHOP]: { shopId: SHOP, verticalId: 'medical' } as never },
      }),
    );
    expect(screen.getByLabelText('3 unread notifications')).toBeInTheDocument();
  });

  it('shows them once both the plan status and the schema have failed', async () => {
    useAuthStore.setState({
      user: { userId: 'u1', role: 'WORKER', shopId: SHOP },
      isAuthenticated: true,
      isLoading: false,
    } as never);
    let fail: () => void = () => undefined;
    const failed = new Promise<null>((resolve) => (fail = () => resolve(null)));
    usePlanStatusStore.setState({ byShopId: {}, fetchPlanStatus: () => failed });
    useVerticalSchemaStore.setState({ fetchShopSchema: () => failed });
    useShopAccessStore.setState({
      byShopId: { [SHOP]: { role: 'WORKER', hr: { employeeId: 'e1' } } as unknown as ShopAccess },
      fetchAccess: vi.fn(async () => null),
    });
    useShopCapabilitiesStore.setState({ fetchCapabilities: vi.fn(async () => null) });
    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <DashboardRouteGuard>
              <DashboardLayout baseMenuGroups={MENU} useDomainNotifications={useHrRows}>
                page
              </DashboardLayout>
            </DashboardRouteGuard>
          ),
        },
      ],
      { initialEntries: ['/dashboard/hr/me'] },
    );
    render(
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('1 unread notifications')).toBeInTheDocument();

    await act(async () => fail());
    expect(screen.getByLabelText('3 unread notifications')).toBeInTheDocument();
  });
});

describe('DashboardLayout after an expired HR shop renews', () => {
  it('brings HR back into the menu without a reload', async () => {
    useAuthStore.setState({
      user: { userId: 'u1', role: 'OWNER', shopId: SHOP },
      isAuthenticated: true,
      isLoading: false,
    } as never);
    const plan = (planExpired: boolean) =>
      usePlanStatusStore.setState({
        byShopId: { [SHOP]: { shopId: SHOP, verticalId: 'hr', planExpired } as never },
        expiredByShopId: { [SHOP]: planExpired },
      });
    usePlanStatusStore.setState({ fetchPlanStatus: async () => null });
    plan(true);
    useVerticalSchemaStore.setState({ fetchShopSchema: async () => null });
    // As the API: refused while expired, answered after.
    useShopAccessStore.setState({
      byShopId: {},
      loading: false,
      error: null,
      fetchAccess: async () => {
        if (usePlanStatusStore.getState().expiredByShopId[SHOP]) return null;
        const access = {
          role: 'OWNER',
          modules: {},
          team: {},
          hr: { permissions: ['VIEW_ATTENDANCE'], employeeId: null },
        } as unknown as ShopAccess;
        useShopAccessStore.setState({ byShopId: { [SHOP]: access } });
        return access;
      },
    });
    useShopCapabilitiesStore.setState({ fetchCapabilities: vi.fn(async () => null) });
    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <DashboardRouteGuard>
              <DashboardLayout baseMenuGroups={MENU}>page</DashboardLayout>
            </DashboardRouteGuard>
          ),
        },
      ],
      { initialEntries: ['/dashboard/plan-payment/result'] },
    );
    render(
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>,
    );
    await screen.findByText('page');
    await act(async () => undefined);
    expect(bell.preload).toHaveBeenLastCalledWith([]);

    await act(async () => plan(false));
    expect(bell.preload).toHaveBeenLastCalledWith(['/dashboard/hr/leave']);
    expect(screen.getByText('HR')).toBeInTheDocument();
  });
});
