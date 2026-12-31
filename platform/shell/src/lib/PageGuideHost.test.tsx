// Feature: guided-tour, R2: when a page's tour starts by itself, and what closing it saves.
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@inventory-platform/session';
import { Box, Input } from '@inventory-platform/ui-kit';
import {
  PAGE_GUIDE_AUTO_START_DELAY_MS,
  PageGuideHost,
  resetPageGuideHostForTests,
} from './PageGuideHost';
import {
  guideTarget,
  requestPageGuideStart,
  resetPageGuidesForTests,
  usePageGuide,
  type PageGuide,
} from '@inventory-platform/routing';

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

const STEPS = [
  { target: guideTarget('demo.one'), title: 'First part', body: 'This is the first part.' },
  { target: guideTarget('demo.two'), title: 'Second part', body: 'This is the second part.' },
];

const markGuideSeen = vi.fn(async () => undefined);
const refreshSeenGuides = vi.fn<() => Promise<string[] | null>>();

function signIn(
  seenGuides: string[] | undefined,
  serverSeen: string[] | null = seenGuides ?? null,
) {
  refreshSeenGuides.mockResolvedValue(serverSeen);
  useAuthStore.setState({
    user: { userId: 'u1', role: 'OWNER', shopId: 'shop-1', seenGuides },
    isAuthenticated: true,
    markGuideSeen,
    refreshSeenGuides,
  });
}

function Page({ guide }: { guide: Partial<PageGuide> | null }) {
  usePageGuide(guide ? { id: 'demo', steps: STEPS, ...guide } : null);
  return (
    <>
      <Input aria-label="Scan box" id="scan-box" />
      <Box data-guide="demo.one">one</Box>
      <Box data-guide="demo.two">two</Box>
    </>
  );
}

function renderPage(guide: Partial<PageGuide> | null = {}) {
  return render(
    <>
      <Page guide={guide} />
      <PageGuideHost />
    </>,
  );
}

/** Let the automatic start run: its delay, then the "seen" check. */
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(PAGE_GUIDE_AUTO_START_DELAY_MS + 50);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  markGuideSeen.mockClear();
  refreshSeenGuides.mockReset();
  // jsdom lays nothing out: give every element a size so the tour's parts count as on the page.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 10,
    y: 10,
    top: 10,
    left: 10,
    width: 100,
    height: 40,
    right: 110,
    bottom: 50,
    toJSON: () => ({}),
  } as DOMRect);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetPageGuidesForTests();
  resetPageGuideHostForTests();
  useAuthStore.setState({ user: null, isAuthenticated: false });
});

describe('PageGuideHost: starting by itself', () => {
  it('starts on the first visit of a user who has not seen the tour', async () => {
    signIn([]);
    renderPage();
    expect(screen.queryByRole('dialog')).toBeNull();

    await settle();

    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();
    expect(markGuideSeen).not.toHaveBeenCalled();
  });

  it('does not start for a user who has seen it, and asks the server nothing', async () => {
    signIn(['demo']);
    renderPage();

    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(refreshSeenGuides).not.toHaveBeenCalled();
  });

  it('does not start when the tour was seen on another device', async () => {
    // this browser's stored copy of the user is behind the account
    signIn([], ['demo']);
    renderPage();

    await settle();

    expect(refreshSeenGuides).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not start when what the user has seen cannot be known (older server, offline)', async () => {
    signIn(undefined, null);
    renderPage();

    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not start while the page says no (items in the bill)', async () => {
    signIn([]);
    renderPage({ canAutoStart: () => false });

    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(markGuideSeen).not.toHaveBeenCalled();
  });

  it('starts on a screen shown as a layer over its page: that is a page, not a dialog', async () => {
    signIn([]);
    render(
      <>
        <Box role="dialog" aria-modal="true" aria-label="Order for T1" data-page-layer="">
          <Page guide={{}} />
        </Box>
        <PageGuideHost />
      </>,
    );

    await settle();

    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();
  });

  it('does not start while a dialog is open', async () => {
    signIn([]);
    render(
      <>
        <Page guide={{}} />
        <Box role="dialog" aria-label="Payment" />
        <PageGuideHost />
      </>,
    );

    await settle();

    expect(screen.queryByRole('dialog', { name: 'First part' })).toBeNull();
    expect(markGuideSeen).not.toHaveBeenCalled();
  });

  it('waits until the page is ready', async () => {
    signIn([]);
    const page = renderPage({ ready: false });
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();

    page.rerender(
      <>
        <Page guide={{ ready: true }} />
        <PageGuideHost />
      </>,
    );
    await settle();

    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();
  });

  it('does nothing on a page without a tour, or with nobody signed in', async () => {
    signIn([]);
    const page = renderPage(null);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    page.unmount();

    useAuthStore.setState({ user: null, isAuthenticated: false });
    renderPage();
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is not started a second time in one sitting when saving "seen" failed', async () => {
    signIn([]);
    const page = renderPage();
    await settle();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).keyboard('{Escape}');
    expect(markGuideSeen).toHaveBeenCalledWith('demo');
    // the save failed, so the account still says "not seen"
    page.unmount();

    renderPage();
    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('PageGuideHost: closing', () => {
  it('Done on the last step saves "seen"', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    signIn([]);
    renderPage();
    await settle();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));

    expect(markGuideSeen).toHaveBeenCalledTimes(1);
    expect(markGuideSeen).toHaveBeenCalledWith('demo');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Skip saves "seen" too', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    signIn([]);
    renderPage();
    await settle();

    await user.click(screen.getByRole('button', { name: 'Skip' }));

    expect(markGuideSeen).toHaveBeenCalledTimes(1);
    expect(markGuideSeen).toHaveBeenCalledWith('demo');
  });

  it('puts the cursor where the page says', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    signIn([]);
    renderPage({ returnFocusTo: () => document.getElementById('scan-box') });
    await settle();

    await user.keyboard('{Escape}');

    expect(screen.getByLabelText('Scan box')).toHaveFocus();
  });

  it('a tour none of whose parts is on the page is not marked as seen', async () => {
    signIn([]);
    renderPage({ steps: [{ target: guideTarget('demo.nowhere'), title: 'Gone', body: 'Gone.' }] });

    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(markGuideSeen).not.toHaveBeenCalled();
  });

  it('tells the page when the tour closes, so it can put its tabs back', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClose = vi.fn();
    signIn([]);
    renderPage({ onClose });
    await settle();

    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaving the page closes the tour without saving anything', async () => {
    signIn([]);
    const page = renderPage();
    await settle();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    page.rerender(
      <>
        <Page guide={null} />
        <PageGuideHost />
      </>,
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(markGuideSeen).not.toHaveBeenCalled();
  });
});

describe('PageGuideHost: Show me around', () => {
  it('starts the tour again for a user who has already seen it', async () => {
    signIn(['demo']);
    renderPage();
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => requestPageGuideStart());

    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();
    expect(refreshSeenGuides).not.toHaveBeenCalled();
  });

  it('starts even when the page would not start it by itself', async () => {
    signIn(['demo']);
    renderPage({ canAutoStart: () => false });

    act(() => requestPageGuideStart());

    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();
  });

  it('does nothing on a page without a tour', () => {
    signIn([]);
    renderPage(null);

    act(() => requestPageGuideStart());

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
