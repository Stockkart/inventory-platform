// Feature: team-app-requests-notices R3.1–R3.2. Notices on the web: the list with read counts,
// writing one for everyone or for chosen people, who read it, and withdrawing it.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import { useAuthStore, useShopAccessStore } from '@inventory-platform/session';
import type { NoticeResponse } from '@inventory-platform/hr/types';
import { noticeReadText } from '@inventory-platform/hr/types';
import { NoticesPage } from '../pages/NoticesPage';

const noticesApi = vi.hoisted(() => ({
  list: vi.fn(),
  recipients: vi.fn(),
  get: vi.fn(),
  send: vi.fn(),
  withdraw: vi.fn(),
}));
vi.mock('../api/notices.api', () => ({ noticesApi }));

const SHOP = 'shop-1';

function signIn(permissions: HrPermission[]) {
  useAuthStore.setState({ user: { shopId: SHOP, userId: 'u1' } } as never);
  useShopAccessStore.setState({
    byShopId: {
      [SHOP]: {
        owner: false,
        modules: { hr: true },
        hr: { permissions, employeeId: null },
      } as unknown as ShopAccess,
    },
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NoticesPage />
    </QueryClientProvider>,
  );
}

const SENT: NoticeResponse = {
  id: 'n1',
  title: 'Shop closed on Sunday',
  body: 'We are closed this Sunday for the festival.',
  important: true,
  audience: 'EVERYONE',
  status: 'ACTIVE',
  sentByName: 'Ravi Sharma',
  createdAt: '2026-12-03T05:30:00Z',
  recipientCount: 3,
  readCount: 1,
};

const PEOPLE = [
  { employeeId: 'e1', code: 'EMP-001', name: 'Asha', designation: 'Cashier', read: false },
  { employeeId: 'e2', code: 'EMP-002', name: 'Bala', designation: 'Helper', read: false },
  { employeeId: 'e3', code: 'EMP-003', name: 'Chitra', designation: null, read: false },
];

beforeEach(() => {
  noticesApi.list.mockResolvedValue({ items: [SENT], page: 0, size: 20, totalItems: 1 });
  noticesApi.recipients.mockResolvedValue(PEOPLE);
});

afterEach(() => {
  vi.clearAllMocks();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

describe('noticeReadText', () => {
  it('says how many of the recipients read it', () => {
    expect(noticeReadText(1, 3)).toBe('1 of 3 read');
    expect(noticeReadText(0, 3)).toBe('None of 3 read yet');
    expect(noticeReadText(3, 3)).toBe('3 of 3 read');
  });
});

describe('NoticesPage', () => {
  it('needs permission to send notices', () => {
    signIn(['VIEW_ATTENDANCE', 'MARK_ATTENDANCE']);
    renderPage();
    expect(screen.getByText(/permission to send notices/)).toBeInTheDocument();
    expect(noticesApi.list).not.toHaveBeenCalled();
  });

  it('lists sent notices with who they went to and how many read them', async () => {
    signIn(['SEND_NOTICES']);
    renderPage();

    const table = await screen.findByRole('table', { name: 'Notices' });
    expect(await within(table).findByText('Shop closed on Sunday')).toBeInTheDocument();
    expect(within(table).getByText('Important')).toBeInTheDocument();
    expect(within(table).getByText('Everyone · 3 people')).toBeInTheDocument();
    expect(within(table).getByText('1 of 3 read')).toBeInTheDocument();
    expect(within(table).getByText('by Ravi Sharma')).toBeInTheDocument();
    expect(noticesApi.list).toHaveBeenCalledWith({ page: 0, size: 20 });
  });

  it('sends a notice to everyone on the app', async () => {
    signIn(['SEND_NOTICES']);
    noticesApi.send.mockResolvedValue({ ...SENT, important: false });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'New notice' }));
    expect(
      await screen.findByText(/Goes to 3 people on the Stockkart Team app/),
    ).toBeInTheDocument();
    // nothing written yet: refused on the page, nothing sent
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Write a title.')).toBeInTheDocument();
    expect(noticesApi.send).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Title'), 'Shop closed on Sunday');
    await user.type(screen.getByLabelText('Notice'), 'Closed for the festival.');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() =>
      expect(noticesApi.send).toHaveBeenCalledWith({
        title: 'Shop closed on Sunday',
        body: 'Closed for the festival.',
        important: false,
        audience: 'EVERYONE',
        employeeIds: [],
      }),
    );
  });

  it('sends to chosen people only, found by name', async () => {
    signIn(['SEND_NOTICES']);
    noticesApi.send.mockResolvedValue({ ...SENT, audience: 'CHOSEN', recipientCount: 1 });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'New notice' }));
    await user.type(screen.getByLabelText('Title'), 'Stock count');
    await user.type(screen.getByLabelText('Notice'), 'Come at 8 tomorrow.');
    await user.click(
      screen.getByLabelText('Important: shown with a mark and kept at the top until read'),
    );
    await user.click(screen.getByRole('button', { name: 'Chosen employees' }));
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Choose at least one person.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Find a person'), 'bal');
    expect(screen.queryByLabelText(/Asha/)).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('Bala · EMP-002 · Helper'));
    expect(screen.getByText('1 person chosen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() =>
      expect(noticesApi.send).toHaveBeenCalledWith({
        title: 'Stock count',
        body: 'Come at 8 tomorrow.',
        important: true,
        audience: 'CHOSEN',
        employeeIds: ['e2'],
      }),
    );
  });

  it('says so when nobody is on the app yet', async () => {
    signIn(['SEND_NOTICES']);
    noticesApi.recipients.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'New notice' }));
    expect(
      await screen.findByText(/Nobody in your shop uses the Stockkart Team app yet/),
    ).toBeInTheDocument();
  });

  it('shows who read it, not read first, and withdraws it after asking', async () => {
    signIn(['SEND_NOTICES']);
    noticesApi.get.mockResolvedValue({
      ...SENT,
      recipients: [
        { employeeId: 'e2', code: 'EMP-002', name: 'Bala', read: false },
        { employeeId: 'e1', code: 'EMP-001', name: 'Asha', read: true },
      ],
    });
    noticesApi.withdraw.mockResolvedValue({ ...SENT, status: 'WITHDRAWN' });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Open Shop closed on Sunday' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Bala · EMP-002')).toBeInTheDocument();
    expect(within(dialog).getByText('Not yet')).toBeInTheDocument();
    expect(within(dialog).getByText('Read')).toBeInTheDocument();
    expect(noticesApi.get).toHaveBeenCalledWith('n1');

    await user.click(within(dialog).getByRole('button', { name: 'Withdraw' }));
    expect(await screen.findByText(/disappears from the Stockkart Team app/)).toBeInTheDocument();
    const confirms = screen.getAllByRole('button', { name: 'Withdraw' });
    await user.click(confirms[confirms.length - 1]);
    await waitFor(() => expect(noticesApi.withdraw).toHaveBeenCalledWith('n1'));
  });
});
