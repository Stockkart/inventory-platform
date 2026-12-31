// Worker-app 10.3 / 10.5: "Request profile details" on the employee's Profile tab (R8.7). The
// button is for ADD_EDIT_EMPLOYEES and a linked login only; once asked, the card says when
// ("Requested on 12 May 2026", the Indian calendar day) instead of offering the button again.
// The same card rendered through the detail page is covered in EmployeePages.test.tsx.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import { useAuthStore, useNotify, useShopAccessStore } from '@inventory-platform/session';
import type { EmployeeResponse } from '@inventory-platform/hr/types';
import { EmployeeProfileTab } from './EmployeeProfileTab';

const employeesApi = vi.hoisted(() => ({
  update: vi.fn(),
  exit: vi.fn(),
  linkableLogins: vi.fn(),
  changeShifts: vi.fn(),
}));
// The tab renders `EmployeePairingCard` (HR-module R2.1); its own tests live next to it.
const pairingApi = vi.hoisted(() => ({ state: vi.fn(), createCode: vi.fn(), unpair: vi.fn() }));
const joinRequestsApi = vi.hoisted(() => ({ requestProfile: vi.fn() }));
// The tab renders `EmployeeShiftCard` (employee-shifts S2.3), which reads the shop's shifts.
const settingsApi = vi.hoisted(() => ({ getSettings: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: settingsApi }));
vi.mock('../api/employees.api', () => ({ employeesApi }));
vi.mock('../api/pairing.api', () => ({ pairingApi }));
vi.mock('../api/join-requests.api', () => ({ joinRequestsApi }));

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

function renderTab(employee: EmployeeResponse) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <EmployeeProfileTab employee={employee} />
    </QueryClientProvider>,
  );
  return {
    rerender: (next: EmployeeResponse) =>
      view.rerender(
        <QueryClientProvider client={client}>
          <EmployeeProfileTab employee={next} />
        </QueryClientProvider>,
      ),
  };
}

const RAVI: EmployeeResponse = {
  id: 'e1',
  code: 'EMP-001',
  name: 'Ravi Kumar',
  designation: 'Helper',
  phone: '9876543210',
  status: 'ACTIVE',
  joinDate: '2026-01-05',
  payType: 'MONTHLY',
  salaryAmount: 14500,
  salaryRevisions: [],
  paymentMethod: 'CASH',
  payHidden: false,
  revision: 1,
};
const LINKED: EmployeeResponse = { ...RAVI, userId: 'u9' };
// 20:30 UTC on 11 May is already 12 May in Asia/Kolkata.
const REQUESTED: EmployeeResponse = { ...LINKED, profileRequestedAt: '2026-05-11T20:30:00Z' };

const EDITOR: HrPermission[] = ['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES'];

// While the server answers, the spinner's "Loading" joins the accessible name.
const requestProfileButton = () => screen.getByRole('button', { name: /Request profile details$/ });
const noRequestProfileButton = () =>
  screen.queryByRole('button', { name: /Request profile details$/ });

beforeEach(() => {
  employeesApi.linkableLogins.mockResolvedValue([]);
  pairingApi.state.mockResolvedValue({ state: 'NOT_PAIRED' });
  settingsApi.getSettings.mockResolvedValue({
    saved: true,
    workStart: '09:00',
    workEnd: '21:00',
    shifts: [
      { id: 'm', name: 'Morning', workStart: '07:00', workEnd: '15:00', activeEmployees: 1 },
      { id: 'e', name: 'Evening', workStart: '15:00', workEnd: '23:00', activeEmployees: 0 },
    ],
  });
  employeesApi.changeShifts.mockResolvedValue({ changed: 1, skipped: 0, ownHoursCleared: 0 });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

describe('EmployeeProfileTab — Request profile details (worker-app R8.7)', () => {
  it('offers the button for ADD_EDIT_EMPLOYEES on a linked employee, and nothing is asked yet', () => {
    signIn(EDITOR);
    renderTab(LINKED);
    expect(screen.getByRole('heading', { name: 'Profile details' })).toBeInTheDocument();
    expect(requestProfileButton()).toBeEnabled();
    expect(screen.queryByText(/^Requested on/)).toBeNull();
    expect(joinRequestsApi.requestProfile).not.toHaveBeenCalled();
  });

  it('asks the server once, shows the button busy meanwhile, then confirms by name', async () => {
    const user = userEvent.setup();
    const notifySuccess = vi.spyOn(useNotify, 'success');
    signIn(EDITOR);
    let resolveRequest: (value: EmployeeResponse) => void = () => undefined;
    joinRequestsApi.requestProfile.mockImplementation(
      () =>
        new Promise<EmployeeResponse>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const { rerender } = renderTab(LINKED);

    await user.click(requestProfileButton());
    expect(joinRequestsApi.requestProfile).toHaveBeenCalledTimes(1);
    expect(joinRequestsApi.requestProfile).toHaveBeenCalledWith('e1');
    // While the server answers: no second request possible.
    await waitFor(() => expect(requestProfileButton()).toHaveAttribute('aria-busy', 'true'));
    expect(requestProfileButton()).toBeDisabled();
    await user.click(requestProfileButton());
    expect(joinRequestsApi.requestProfile).toHaveBeenCalledTimes(1);

    resolveRequest(REQUESTED);
    await waitFor(() =>
      expect(notifySuccess).toHaveBeenCalledWith('Asked Ravi Kumar for their profile details'),
    );

    // The parent re-reads the employee with the stamp set (the mutation seeds the detail query).
    rerender(REQUESTED);
    expect(screen.getByText('Requested on 12 May 2026')).toBeInTheDocument();
    expect(noRequestProfileButton()).toBeNull();
  });

  it('shows "Requested on <Indian calendar day>" instead of the button once asked', () => {
    signIn(EDITOR);
    renderTab(REQUESTED);
    expect(screen.getByRole('heading', { name: 'Profile details' })).toBeInTheDocument();
    expect(screen.getByText('Requested on 12 May 2026')).toBeInTheDocument();
    expect(noRequestProfileButton()).toBeNull();
    // The stamp is a day, not a time, and never the raw instant.
    expect(screen.queryByText(/2026-05-11|20:30/)).toBeNull();
  });

  it('shows a server refusal word for word and offers the button again', async () => {
    const user = userEvent.setup();
    const notifyError = vi.spyOn(useNotify, 'error');
    signIn(EDITOR);
    joinRequestsApi.requestProfile.mockRejectedValue(new Error('EMP-001 has exited.'));
    renderTab(LINKED);

    await user.click(requestProfileButton());
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith('EMP-001 has exited.'));
    expect(requestProfileButton()).toBeEnabled();
    expect(screen.queryByText(/^Requested on/)).toBeNull();
  });

  it('is hidden without ADD_EDIT_EMPLOYEES, even when already requested', () => {
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES']);
    renderTab(REQUESTED);
    expect(screen.getByText('EMP-001')).toBeInTheDocument();
    expect(noRequestProfileButton()).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Profile details' })).toBeNull();
    expect(screen.queryByText(/^Requested on/)).toBeNull();
  });

  it('is hidden when the employee has no linked login: there is nobody to ask', () => {
    signIn(EDITOR);
    renderTab(RAVI);
    expect(screen.getByRole('button', { name: 'Edit details' })).toBeInTheDocument();
    expect(noRequestProfileButton()).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Profile details' })).toBeNull();
  });
});

describe('EmployeeProfileTab — Shift card (employee-shifts S2.3, S4.3)', () => {
  const ON_MORNING: EmployeeResponse = {
    ...RAVI,
    hoursSource: 'SHIFT',
    shiftToday: { id: 'm', name: 'Morning' },
    shiftChanges: [
      // oldest first, as the server sends them
      { from: '2026-01-05', shiftId: null, shiftName: null },
      { from: '2026-02-01', shiftId: 'gone', shiftName: null },
      { from: '2026-03-01', shiftId: 'm', shiftName: 'Morning' },
    ],
  };

  it("shows today's shift with its times and the history, newest first", async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderTab(ON_MORNING);
    expect(await screen.findByText('Today: Morning (07:00–15:00)')).toBeInTheDocument();
    const lines = within(screen.getByRole('list', { name: 'Shift history' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(lines[0]).toMatch(/Morning$/);
    expect(lines[1]).toMatch(/A deleted shift/);
    expect(lines[2]).toMatch(/Shop hours$/);
    // no "Change shift" without ADD_EDIT_EMPLOYEES
    expect(screen.queryByRole('button', { name: 'Change shift' })).toBeNull();
  });

  it('says own hours win over the shift', async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderTab({ ...ON_MORNING, hoursSource: 'OWN', workStart: '10:00', workEnd: '18:00' });
    expect(await screen.findByText('Today: Own hours (10:00–18:00)')).toBeInTheDocument();
    expect(screen.getByText('Own hours win over the shift Morning.')).toBeInTheDocument();
  });

  it('changes the shift with the same request for one person', async () => {
    const user = userEvent.setup();
    signIn(EDITOR);
    renderTab(ON_MORNING);
    await user.click(screen.getByRole('button', { name: 'Change shift' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('option', { name: /Evening/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Change shift' }));
    await waitFor(() =>
      expect(employeesApi.changeShifts).toHaveBeenCalledWith(
        expect.objectContaining({ employeeIds: ['e1'], shiftId: 'e' }),
      ),
    );
  });
});

describe('EmployeeProfileTab — Mark as exited', () => {
  it('takes any day from the join date on, a later one included', async () => {
    signIn(EDITOR);
    employeesApi.exit.mockResolvedValue({ ...RAVI, status: 'EXITED', exitDate: '2099-01-31' });
    renderTab(RAVI);
    await userEvent.click(screen.getByRole('button', { name: 'Mark as exited' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Mark Ravi Kumar as exited' }));
    const date = dialog.getByLabelText('Last working day');
    const save = dialog.getByRole('button', { name: 'Mark as exited' });

    fireEvent.change(date, { target: { value: '2026-01-04' } });
    await userEvent.click(save);
    expect(dialog.getByText('Exit date cannot be before the join date')).toBeInTheDocument();
    expect(employeesApi.exit).not.toHaveBeenCalled();

    fireEvent.change(date, { target: { value: '2099-01-31' } });
    await userEvent.click(save);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(employeesApi.exit).toHaveBeenCalledExactlyOnceWith('e1', { exitDate: '2099-01-31' });
  });
});
