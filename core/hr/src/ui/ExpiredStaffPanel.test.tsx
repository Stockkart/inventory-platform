import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiClient } from '@inventory-platform/api-client';
import type { ShopAccess } from '@inventory-platform/access';
import { useAuthStore, useShopAccessStore } from '@inventory-platform/session';
import { ExpiredStaffPanel } from './ExpiredStaffPanel';
import { useHrHeaderNotifications } from './hrHeaderNotifications';

const SHOP = 'shop-1';
const WARNING = 'This cannot be undone. If they come back, you add them again as a new employee.';
const ASK_OWNER = 'Ask the owner to do this.';
// 01:30 on 31 December in India, still the 30th in UTC.
const NOW = new Date('2026-12-30T20:00:00Z');
const TODAY = '2026-12-31';

const get = vi.spyOn(apiClient, 'get');
const post = vi.spyOn(apiClient, 'post');
const onStaffLeft = vi.fn();

let staff: {
  id: string;
  name: string;
  code: string;
  status: string;
  joinDate: string;
  userId?: string;
}[];

/** `GET /hr/employees` as the API pages it. */
function answerList(params: Record<string, string> = {}) {
  const page = Number(params.page ?? 0);
  const size = Number(params.size ?? 20);
  return {
    data: {
      items: staff.slice(page * size, (page + 1) * size),
      page: { page, size, totalItems: staff.length, totalPages: Math.ceil(staff.length / size) },
    },
  };
}

function person(n: number, name = `Person ${n}`) {
  return { id: `e${n}`, name, code: `EMP-${n}`, status: 'ACTIVE', joinDate: '2026-01-05' };
}

function Bell() {
  useHrHeaderNotifications();
  return null;
}

function renderPanel({ bell = false } = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {bell ? <Bell /> : null}
      <ExpiredStaffPanel staffCount={8} onStaffLeft={onStaffLeft} />
    </QueryClientProvider>,
  );
}

async function openDialog(name = 'Ravi Kumar') {
  await userEvent.click(await screen.findByRole('button', { name: `Mark as left: ${name}` }));
  return within(screen.getByRole('dialog', { name: `Mark ${name} as left` }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  useAuthStore.setState({ user: { shopId: SHOP, userId: 'u1' } } as never);
  staff = [person(1, 'Ravi Kumar'), person(2, 'Sita Devi')];
  get.mockImplementation(async (path, params) => {
    if (path === '/hr/employees') return answerList(params);
    return { data: { items: [], cursor: null } };
  });
  post.mockImplementation(async (path) => {
    const id = String(path).split('/')[3];
    const left = staff.find((e) => e.id === id);
    staff = staff.filter((e) => e.id !== id);
    return { data: { ...left, status: 'EXITED' } };
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

describe('ExpiredStaffPanel', () => {
  it('lists the staff not marked as left, with the count the API gave', async () => {
    renderPanel();
    expect(await screen.findByText('Ravi Kumar')).toBeInTheDocument();
    expect(screen.getByText('Sita Devi')).toBeInTheDocument();
    expect(screen.getByText('Staff counted for your plan: 8')).toBeInTheDocument();
    expect(
      screen.getByText('People with a future leaving date are still counted until that date.'),
    ).toBeInTheDocument();
    expect(get.mock.calls[0][1]).toMatchObject({ status: 'ACTIVE' });
  });

  it('asks before each removal and sends nothing on cancel', async () => {
    renderPanel();
    const dialog = await openDialog();
    expect(dialog.getByText(WARNING)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(onStaffLeft).not.toHaveBeenCalled();
  });

  it('starts on today in India and refuses a later date or one before joining', async () => {
    renderPanel();
    const dialog = await openDialog();
    const date = dialog.getByLabelText('Last working day');
    expect(date).toHaveValue(TODAY);
    expect(date).toHaveAttribute('max', TODAY);
    expect(date).toHaveAttribute('min', '2026-01-05');
    const save = dialog.getByRole('button', { name: 'Mark as left' });

    fireEvent.change(date, { target: { value: '2027-01-01' } });
    await userEvent.click(save);
    expect(dialog.getByText('Exit date cannot be after today')).toBeInTheDocument();

    fireEvent.change(date, { target: { value: '2026-01-04' } });
    await userEvent.click(save);
    expect(dialog.getByText('Exit date cannot be before the join date')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('marks the person as left, then refreshes the list and the staff count', async () => {
    renderPanel();
    const dialog = await openDialog();
    await userEvent.click(dialog.getByRole('button', { name: 'Mark as left' }));
    await waitFor(() => expect(screen.queryByText('Ravi Kumar')).not.toBeInTheDocument());
    expect(post).toHaveBeenCalledExactlyOnceWith('/hr/employees/e1/exit', { exitDate: TODAY });
    expect(onStaffLeft).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Sita Devi')).toBeInTheDocument();
  });

  it('stays saving until the list is fresh, so nobody is marked twice', async () => {
    renderPanel();
    const dialog = await openDialog();
    let answer: () => void = () => undefined;
    get.mockImplementationOnce(
      () => new Promise((resolve) => (answer = () => resolve(answerList() as never))),
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Mark as left' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: /Saving/ })).toBeDisabled();
    expect(onStaffLeft).not.toHaveBeenCalled();

    answer();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText('Ravi Kumar')).not.toBeInTheDocument();
    expect(onStaffLeft).toHaveBeenCalledOnce();
  });

  it("lists the signed-in user's own record without the button", async () => {
    staff = [
      { ...person(1, 'Ravi Kumar'), userId: 'u1' },
      { ...person(2, 'Sita Devi'), userId: 'u2' },
    ];
    renderPanel();
    expect(await screen.findByText('Ravi Kumar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as left: Ravi Kumar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Mark as left: Sita Devi' })).toBeEnabled();
  });

  it('asks the API only for the list and the exit, and wakes no other HR query', async () => {
    // Access from before the plan ended keeps the header bell on; it must not be asked again.
    useShopAccessStore.setState({
      byShopId: {
        [SHOP]: {
          owner: true,
          hr: { permissions: ['ADD_EDIT_EMPLOYEES'], employeeId: null },
        } as unknown as ShopAccess,
      },
    });
    renderPanel({ bell: true });
    const dialog = await openDialog();
    const bellCalls = () => get.mock.calls.filter(([path]) => path !== '/hr/employees').length;
    expect(bellCalls()).toBe(1);

    await userEvent.click(dialog.getByRole('button', { name: 'Mark as left' }));
    await waitFor(() => expect(screen.queryByText('Ravi Kumar')).not.toBeInTheDocument());
    expect(bellCalls()).toBe(1);
    expect(get.mock.calls.filter(([path]) => path === '/hr/employees')).toHaveLength(2);
    expect(post.mock.calls.map(([path]) => path)).toEqual(['/hr/employees/e1/exit']);
  });

  it('tells someone who may not mark staff as left to ask the owner', async () => {
    post.mockRejectedValue(new ApiError('Access denied', { status: 403 }));
    renderPanel();
    const dialog = await openDialog();
    await userEvent.click(dialog.getByRole('button', { name: 'Mark as left' }));
    expect(await dialog.findByText(ASK_OWNER)).toBeInTheDocument();
    expect(onStaffLeft).not.toHaveBeenCalled();
  });

  it('shows any other refusal in the dialog, and not on the next person', async () => {
    post.mockRejectedValue(new ApiError('Server is busy', { status: 500 }));
    renderPanel();
    const dialog = await openDialog();
    await userEvent.click(dialog.getByRole('button', { name: 'Mark as left' }));
    expect(await dialog.findByText('Server is busy')).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    const next = await openDialog('Sita Devi');
    expect(next.queryByText('Server is busy')).not.toBeInTheDocument();
  });

  it('tells someone who may not see the staff to ask the owner, with no error', async () => {
    get.mockRejectedValue(new ApiError('Access denied', { status: 403 }));
    renderPanel();
    expect(await screen.findByText(ASK_OWNER)).toBeInTheDocument();
    expect(screen.queryByText('Access denied')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('offers a retry when the list does not load', async () => {
    get.mockRejectedValueOnce(new ApiError('Network error', { status: 0 }));
    renderPanel();
    expect(await screen.findByText('Network error')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Ravi Kumar')).toBeInTheDocument();
    expect(screen.queryByText('Network error')).not.toBeInTheDocument();
  });

  it('says so when nobody is left to mark', async () => {
    staff = [];
    renderPanel();
    expect(await screen.findByText('No staff to mark as left')).toBeInTheDocument();
  });

  it('reaches every page, and steps back when the last page empties', async () => {
    staff = Array.from({ length: 21 }, (_, i) => person(i + 1));
    renderPanel();
    await screen.findByText('Person 1');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    const dialog = await openDialog('Person 21');
    await userEvent.click(dialog.getByRole('button', { name: 'Mark as left' }));
    expect(await screen.findByText('Person 1')).toBeInTheDocument();
    expect(screen.queryByText('Person 21')).not.toBeInTheDocument();
  });
});
