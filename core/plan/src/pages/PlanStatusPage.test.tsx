import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXTRA_STAFF_PAYMENT_PATH } from '@inventory-platform/contracts';
import { useAuthStore, usePlanStatusStore } from '@inventory-platform/session';
import { PlanStatusPage } from './PlanStatusPage';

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
  getShopStatus: vi.fn(),
  getShopEntitlements: vi.fn(),
  getActiveCampaign: vi.fn(),
  listAddOnOptions: vi.fn(),
}));
vi.mock('../api/plans.api', () => ({ plansApi: api }));

const SHOP = 'shop-1';
const HR_PLAN = {
  id: 'hr-b',
  planName: 'HR Plus',
  code: 'HR_B',
  verticalId: 'hr',
  staffLimit: 3,
  arcPrice: 100,
  features: ['BIOMETRIC_ATTENDANCE', 'SALARY'],
};
const GROWTH = { id: 'g', planName: 'Growth', code: 'GROWTH', arcPrice: 900, features: [] };

function signIn(verticalId: string) {
  useAuthStore.setState({ user: { shopId: SHOP } } as never);
  usePlanStatusStore.setState({ byShopId: { [SHOP]: { shopId: SHOP, verticalId } as never } });
}

function entitlements(over: object = {}) {
  return {
    planId: 'hr-a',
    planCode: 'HR_A',
    source: 'PLAN',
    features: ['BIOMETRIC_ATTENDANCE'],
    enforcement: 'ENFORCE',
    userLimit: null,
    userCount: 2,
    ocrLimit: null,
    ocrUsed: 0,
    expiresAt: null,
    ...over,
  };
}

function renderPage(expiredStaffPanel?: ReactNode) {
  const router = createMemoryRouter(
    [
      {
        path: '/dashboard/plan-status',
        element: <PlanStatusPage expiredStaffPanel={expiredStaffPanel} />,
      },
      { path: '*', element: null },
    ],
    { initialEntries: ['/dashboard/plan-status'] },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const SALES_TILES = ['Billing amount', 'Bills', 'SMS', 'WhatsApp', 'Invoice scans'];

beforeEach(() => {
  vi.clearAllMocks();
  signIn('hr');
  api.listForShop.mockResolvedValue([HR_PLAN]);
  api.getShopStatus.mockResolvedValue({
    shopId: SHOP,
    planId: 'hr-a',
    plan: { ...HR_PLAN, id: 'hr-a', planName: 'HR Basic', code: 'HR_A' },
    planExpiryDate: null,
    trial: false,
    canBuyAddOnsAlone: true,
  });
  api.getShopEntitlements.mockResolvedValue(entitlements({ staffLimit: 8, staffCount: 8 }));
  api.getActiveCampaign.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null } as never);
  usePlanStatusStore.setState({ byShopId: {} });
});

describe('PlanStatusPage for an HR shop', () => {
  it('shows staff used and opens the extra-staff purchase at the limit', async () => {
    const router = renderPage();
    expect(await screen.findByText('8 of 8 staff used')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Buy extra staff' }));
    expect(router.state.location.pathname + router.state.location.search).toBe(
      EXTRA_STAFF_PAYMENT_PATH,
    );
  });

  it('does not push extra staff below the limit', async () => {
    api.getShopEntitlements.mockResolvedValue(entitlements({ staffLimit: 8, staffCount: 7 }));
    renderPage();
    expect(await screen.findByText('7 of 8 staff used')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buy extra staff' })).not.toBeInTheDocument();
  });

  it('hides the staff row when the shop has no staff limit', async () => {
    api.getShopEntitlements.mockResolvedValue(entitlements({ staffLimit: null, staffCount: 8 }));
    renderPage();
    expect(await screen.findByText('Used 2 users')).toBeInTheDocument();
    expect(screen.queryByText(/staff used/)).not.toBeInTheDocument();
  });

  it('leaves out sales usage, the sale banner and features HR plans do not sell', async () => {
    renderPage();
    await screen.findByText('8 of 8 staff used');
    for (const tile of SALES_TILES) expect(screen.queryByText(tile)).not.toBeInTheDocument();
    expect(api.getActiveCampaign).not.toHaveBeenCalled();
    const included = within(
      document.querySelector('[data-guide="plan-status.features"]') as HTMLElement,
    );
    expect(await included.findByText('Biometric attendance')).toBeInTheDocument();
    expect(included.getByText('Staff salary')).toBeInTheDocument();
    expect(included.queryByText('Customer credit balance')).not.toBeInTheDocument();
  });

  it('never lists ordinary plans, even from an older API', async () => {
    api.listForShop.mockResolvedValue([GROWTH, HR_PLAN]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'HR Plus' })).toBeInTheDocument();
    expect(screen.queryByText('Growth')).not.toBeInTheDocument();
  });
});

describe('PlanStatusPage for a shop that is not HR', () => {
  it('keeps its usage tiles, sale banner and full feature list, with no staff row', async () => {
    signIn('medical');
    api.listForShop.mockResolvedValue([GROWTH]);
    api.getShopEntitlements.mockResolvedValue(entitlements());
    renderPage();
    expect(await screen.findByText('Invoice scans')).toBeInTheDocument();
    for (const tile of SALES_TILES) expect(screen.getByText(tile)).toBeInTheDocument();
    expect(screen.getByText('Customer credit balance')).toBeInTheDocument();
    expect(screen.queryByText(/staff used/)).not.toBeInTheDocument();
    expect(api.getActiveCampaign).toHaveBeenCalled();
    expect(await screen.findByRole('heading', { name: 'Growth' })).toBeInTheDocument();
    expect(api.list).not.toHaveBeenCalled();
  });
});

describe('PlanStatusPage staff panel of an expired HR shop', () => {
  const status = (over: object) =>
    api.getShopStatus.mockResolvedValue({
      shopId: SHOP,
      planId: 'hr-a',
      planExpiryDate: null,
      trial: false,
      ...over,
    });

  it.each([
    ['an ended plan', { planExpired: true }],
    ['an ended trial', { trial: true, trialExpired: true, planExpired: true }],
  ])('shows above the plan cards after %s', async (_, over) => {
    status(over);
    renderPage(<>STAFF PANEL</>);
    const panel = await screen.findByText('STAFF PANEL');
    const plans = screen.getByRole('heading', { name: 'Choose a plan' });
    expect(panel.compareDocumentPosition(plans) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ['an HR shop on a running plan', 'hr', {}],
    ['an HR shop on trial', 'hr', { trial: true }],
    ['an expired shop that is not HR', 'medical', { planExpired: true }],
  ])('stays out for %s', async (_, verticalId, over) => {
    signIn(verticalId);
    status(over);
    renderPage(<>STAFF PANEL</>);
    await screen.findByText('Current plan');
    expect(screen.queryByText('STAFF PANEL')).not.toBeInTheDocument();
  });
});
