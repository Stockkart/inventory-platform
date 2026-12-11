// Feature: guided-tour, R5: the owner's "Get started" card on Overview.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore, useShopAccessStore } from '@inventory-platform/session';
import type { ShopAccess } from '@inventory-platform/access';
import { Text } from '@inventory-platform/ui-kit';
import type { GettingStartedStatus } from '@inventory-platform/shell/types';
import {
  GET_STARTED_REUSE_MS,
  GetStartedCard,
  getStartedGuideId,
  resetGetStartedCardForTests,
} from './GetStartedCard';

vi.mock('@inventory-platform/api-client', () => ({
  apiClient: {
    setToken: vi.fn(),
    setShopId: vi.fn(),
    getShopId: vi.fn(() => 'shop-1'),
    setPlanExpiredHandler: vi.fn(),
    setUnauthorizedHandler: vi.fn(),
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

const api = vi.hoisted(() => ({ getStatus: vi.fn() }));
vi.mock('../api/gettingStarted.api', () => ({ gettingStartedApi: api }));

const markGuideSeen = vi.fn(async () => undefined);
const refreshSeenGuides = vi.fn<() => Promise<string[] | null>>();
const ID = 'get-started.shop-1';

function status(over: Partial<GettingStartedStatus> = {}): GettingStartedStatus {
  return { hasProduct: false, hasSale: false, invoiceSetUp: false, hasStaff: false, ...over };
}

function signIn({
  owner = true,
  seenGuides = [] as string[] | undefined,
  serverSeen = seenGuides ?? null,
}: { owner?: boolean; seenGuides?: string[]; serverSeen?: string[] | null } = {}) {
  refreshSeenGuides.mockResolvedValue(serverSeen);
  useAuthStore.setState({
    user: { userId: 'u1', role: owner ? 'OWNER' : 'CASHIER', shopId: 'shop-1', seenGuides },
    isAuthenticated: true,
    markGuideSeen,
    refreshSeenGuides,
  });
  useShopAccessStore.setState({ byShopId: { 'shop-1': { owner } as ShopAccess } });
}

function Where() {
  const location = useLocation();
  return <Text data-testid="where">{location.pathname + location.search}</Text>;
}

function renderCard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<GetStartedCard sellPath="/dashboard/scan-sell" />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Give the card's checks time to finish when the test expects it to stay hidden. */
async function settled() {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

beforeEach(() => {
  api.getStatus.mockReset();
  markGuideSeen.mockClear();
  refreshSeenGuides.mockReset();
});

afterEach(() => {
  cleanup();
  resetGetStartedCardForTests();
  useAuthStore.setState({ user: null, isAuthenticated: false });
  useShopAccessStore.setState({ byShopId: {} });
});

describe('GetStartedCard', () => {
  it('uses an id the API accepts', () => {
    expect(getStartedGuideId('6b1baa7d0dfe081cd796cb4b')).toMatch(/^[a-z0-9][a-z0-9.-]{0,63}$/);
  });

  it('a new shop sees four open rows and 0 of 4 done', async () => {
    signIn();
    api.getStatus.mockResolvedValue(status());
    renderCard();

    expect(await screen.findByRole('heading', { name: 'Get started' })).toBeInTheDocument();
    expect(screen.getByText('0 of 4 done')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Get started progress' })).toHaveAttribute(
      'value',
      '0',
    );
    for (const name of ['Add product', 'Start selling', 'Set up invoice', 'Invite staff']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getAllByText('(not done yet)')).toHaveLength(4);
    expect(markGuideSeen).not.toHaveBeenCalled();
  });

  it('mounting again shortly after reuses the answer; a later visit asks again', async () => {
    signIn();
    api.getStatus.mockResolvedValue(status());
    const first = renderCard();
    expect(await screen.findByText('0 of 4 done')).toBeInTheDocument();
    first.unmount();
    const second = renderCard();
    expect(await screen.findByText('0 of 4 done')).toBeInTheDocument();
    expect(api.getStatus).toHaveBeenCalledTimes(1);
    second.unmount();

    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + GET_STARTED_REUSE_MS + 1);
    api.getStatus.mockResolvedValue(status({ hasProduct: true }));
    renderCard();

    expect(await screen.findByText('1 of 4 done')).toBeInTheDocument();
    expect(api.getStatus).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });

  it('asks once even when mounted twice in a row (development double effects)', async () => {
    signIn();
    api.getStatus.mockResolvedValue(status());
    const first = renderCard();
    first.unmount();
    renderCard();

    expect(await screen.findByText('0 of 4 done')).toBeInTheDocument();
    expect(api.getStatus).toHaveBeenCalledTimes(1);
  });

  it('a done row shows Done in words and loses its button', async () => {
    signIn();
    api.getStatus.mockResolvedValue(status({ hasProduct: true, invoiceSetUp: true }));
    renderCard();

    expect(await screen.findByText('2 of 4 done')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add product' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set up invoice' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Start selling' })).toBeInTheDocument();
    expect(screen.getAllByText('Done')).toHaveLength(2);
    expect(screen.getAllByText('(done)')).toHaveLength(2);
  });

  it.each([
    ['Add product', '/dashboard/product-entry'],
    ['Start selling', '/dashboard/scan-sell'],
    ['Set up invoice', '/dashboard/profile?tab=invoice'],
    ['Invite staff', '/dashboard/invitations'],
  ])('%s opens %s', async (button, path) => {
    const user = userEvent.setup();
    signIn();
    api.getStatus.mockResolvedValue(status());
    renderCard();

    await user.click(await screen.findByRole('button', { name: button }));

    expect(screen.getByTestId('where')).toHaveTextContent(path);
  });

  it('with all four done it says so once and saves the card as seen', async () => {
    signIn();
    api.getStatus.mockResolvedValue(
      status({ hasProduct: true, hasSale: true, invoiceSetUp: true, hasStaff: true }),
    );
    renderCard();

    expect(await screen.findByRole('heading', { name: 'You are all set' })).toBeInTheDocument();
    expect(screen.getByText('4 of 4 done')).toBeInTheDocument();
    expect(markGuideSeen).toHaveBeenCalledWith(ID);
  });

  it('Dismiss hides the card at once and saves it as seen', async () => {
    const user = userEvent.setup();
    signIn();
    api.getStatus.mockResolvedValue(status({ hasProduct: true }));
    renderCard();

    await user.click(await screen.findByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('heading', { name: 'Get started' })).toBeNull();
    expect(markGuideSeen).toHaveBeenCalledWith(ID);
  });

  it('once finished or dismissed it shows nothing and makes no call at all', async () => {
    signIn({ seenGuides: [ID] });
    renderCard();
    await settled();

    expect(screen.queryByRole('heading')).toBeNull();
    expect(refreshSeenGuides).not.toHaveBeenCalled();
    expect(api.getStatus).not.toHaveBeenCalled();
  });

  it('dismissed on another device: one check of the account, no checklist call', async () => {
    signIn({ seenGuides: [], serverSeen: [ID] });
    renderCard();
    await waitFor(() => expect(refreshSeenGuides).toHaveBeenCalledTimes(1));
    await settled();

    expect(screen.queryByRole('heading')).toBeNull();
    expect(api.getStatus).not.toHaveBeenCalled();
  });

  it('is for the owner only: staff see nothing and nothing is asked', async () => {
    signIn({ owner: false });
    renderCard();
    await settled();

    expect(screen.queryByRole('heading')).toBeNull();
    expect(refreshSeenGuides).not.toHaveBeenCalled();
    expect(api.getStatus).not.toHaveBeenCalled();
  });

  it('shows nothing against an older server that does not know about the card', async () => {
    signIn({ seenGuides: undefined, serverSeen: null });
    renderCard();
    await settled();

    expect(screen.queryByRole('heading')).toBeNull();
    expect(api.getStatus).not.toHaveBeenCalled();
  });

  it('shows nothing, and no error, when the checklist cannot be loaded', async () => {
    signIn();
    api.getStatus.mockRejectedValue(new Error('Access denied'));
    renderCard();
    await waitFor(() => expect(api.getStatus).toHaveBeenCalledTimes(1));
    await settled();

    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(markGuideSeen).not.toHaveBeenCalled();
  });
});
