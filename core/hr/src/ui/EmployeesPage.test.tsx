// HR-module task 10.7: the "App paired" column and filter (R8.12, R1.9) and the Attendance app
// health banner on the HR landing (R10.5).
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@inventory-platform/api-client';
import { EXTRA_STAFF_PAYMENT_PATH } from '@inventory-platform/contracts';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import { useAuthStore, useNotify, useShopAccessStore } from '@inventory-platform/session';
import type {
  AppHealthAlert,
  EmployeeResponse,
  ProfileChangeRequestResponse,
} from '@inventory-platform/hr/types';
import { EmployeesPage } from '../pages/EmployeesPage';
import { appHealthAlertText, formatFailureRate } from './AppHealthBanner';

const employeesApi = vi.hoisted(() => ({
  list: vi.fn(),
  designations: vi.fn(),
  linkableLogins: vi.fn(),
  changeShifts: vi.fn(),
  create: vi.fn(),
}));
const settingsApi = vi.hoisted(() => ({ getSetupStatus: vi.fn(), getSettings: vi.fn() }));
const pairingApi = vi.hoisted(() => ({ health: vi.fn() }));
const joinRequestsApi = vi.hoisted(() => ({ list: vi.fn(), detail: vi.fn() }));
// The bell polls for ADD_EDIT_EMPLOYEES since the Join requests inbox (worker-app R10.5).
const meApi = vi.hoisted(() => ({ notifications: vi.fn() }));
vi.mock('../api/employees.api', () => ({ employeesApi }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: settingsApi }));
vi.mock('../api/pairing.api', () => ({ pairingApi }));
vi.mock('../api/join-requests.api', () => ({ joinRequestsApi }));
const profileChangesApi = vi.hoisted(() => ({ list: vi.fn(), decide: vi.fn() }));
vi.mock('../api/profile-changes.api', () => ({ profileChangesApi }));
vi.mock('../api/me.api', () => ({ meApi }));

const SHOP = 'shop-1';

function signIn(permissions: HrPermission[], paymentPlan = false) {
  useAuthStore.setState({
    user: {
      shopId: SHOP,
      userId: 'u1',
      shops: [{ shopId: SHOP, shopName: 'Main Street Stores' }],
    },
  } as never);
  useShopAccessStore.setState({
    byShopId: {
      [SHOP]: {
        owner: false,
        modules: { hr: true, paymentPlan },
        hr: { permissions, employeeId: null },
      } as unknown as ShopAccess,
    },
  });
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/dashboard/hr/employees', element: <EmployeesPage /> },
      { path: '*', element: null },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

function employee(over: Partial<EmployeeResponse> & Pick<EmployeeResponse, 'id' | 'name'>) {
  return {
    code: `EMP-${over.id}`,
    status: 'ACTIVE',
    joinDate: '2026-01-05',
    payType: 'MONTHLY',
    salaryAmount: 10000,
    salaryRevisions: [],
    paymentMethod: 'CASH',
    payHidden: false,
    ...over,
  } as EmployeeResponse;
}

const RAVI = employee({ id: 'e1', name: 'Ravi Kumar', appPaired: true });
const SITA = employee({ id: 'e2', name: 'Sita Devi', appPaired: false });
const OLD = employee({ id: 'e3', name: 'Mohan Lal' });

const page = (items: EmployeeResponse[]) => ({
  items,
  page: { page: 0, size: 20, totalItems: items.length, totalPages: 1 },
});

const ALERT: AppHealthAlert = {
  shopId: SHOP,
  rate: 0.0625,
  failed: 2,
  attempts: 32,
  raisedAt: '2026-04-03T09:12:00Z',
};

beforeEach(() => {
  employeesApi.list.mockResolvedValue(page([RAVI, SITA, OLD]));
  employeesApi.designations.mockResolvedValue(['Helper']);
  employeesApi.linkableLogins.mockResolvedValue([]);
  pairingApi.health.mockResolvedValue({ alerts: [] });
  profileChangesApi.list.mockResolvedValue([]);
  joinRequestsApi.list.mockResolvedValue({ items: [], pendingCount: 2, page: 0 });
  meApi.notifications.mockResolvedValue({ items: [], cursor: null });
  settingsApi.getSetupStatus.mockResolvedValue({
    settingsSaved: true,
    employeeCount: 3,
    attendanceMarked: false,
  });
  settingsApi.getSettings.mockResolvedValue({
    saved: true,
    revision: 1,
    shifts: [
      { id: 'm', name: 'Morning', workStart: '07:00', workEnd: '15:00', activeEmployees: 1 },
    ],
  });
  employeesApi.changeShifts.mockResolvedValue({ changed: 2, skipped: 0, ownHoursCleared: 1 });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

function rowOf(name: string) {
  return screen.getByRole('button', { name }).closest('tr') as HTMLTableRowElement;
}

describe('EmployeesPage — App paired column (R8.12)', () => {
  it('shows Yes / No per employee and a dash when the backend did not say', async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });

    expect(screen.getByRole('columnheader', { name: 'App paired' })).toBeInTheDocument();
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    const col = headers.indexOf('App paired');
    expect(within(rowOf('Ravi Kumar')).getAllByRole('cell')[col]).toHaveTextContent('Yes');
    expect(within(rowOf('Sita Devi')).getAllByRole('cell')[col]).toHaveTextContent('No');
    expect(within(rowOf('Mohan Lal')).getAllByRole('cell')[col]).toHaveTextContent('—');
  });
});

describe('EmployeesPage — App paired filter (R8.12, R1.9)', () => {
  it('sends no paired param by default and sends true / false for Paired / Not paired', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES']);
    const router = renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });
    expect(employeesApi.list).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ paired: expect.anything() }),
    );

    await user.click(screen.getByRole('button', { name: /^App paired/ }));
    await user.click(screen.getByRole('option', { name: 'Paired' }));
    await waitFor(() =>
      expect(employeesApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ paired: true, page: 0 }),
      ),
    );
    expect(router.state.location.search).toBe('?paired=true');

    await user.click(screen.getByRole('button', { name: /App paired\s*:\s*Paired/ }));
    await user.click(screen.getByRole('option', { name: 'Not paired' }));
    await waitFor(() =>
      expect(employeesApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ paired: false }),
      ),
    );
    expect(router.state.location.search).toBe('?paired=false');

    await user.click(screen.getByRole('button', { name: /App paired\s*:\s*Not paired/ }));
    await user.click(screen.getByRole('option', { name: 'All' }));
    await waitFor(() =>
      expect(employeesApi.list).toHaveBeenLastCalledWith(
        expect.not.objectContaining({ paired: expect.anything() }),
      ),
    );
    expect(router.state.location.search).toBe('');
  });

  it('preselects Paired from ?paired=true, the settings-card link', async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?paired=true');
    await screen.findByRole('button', { name: 'Ravi Kumar' });

    expect(screen.getByRole('button', { name: /App paired\s*:\s*Paired/ })).toBeInTheDocument();
    expect(employeesApi.list).toHaveBeenCalledWith(expect.objectContaining({ paired: true }));
    expect(employeesApi.list).not.toHaveBeenCalledWith(
      expect.not.objectContaining({ paired: expect.anything() }),
    );
  });

  it('does not show the get-started guide for an empty filtered list', async () => {
    signIn(['VIEW_EMPLOYEES']);
    employeesApi.list.mockResolvedValue(page([]));
    settingsApi.getSetupStatus.mockResolvedValue({
      settingsSaved: false,
      employeeCount: 0,
      attendanceMarked: false,
    });
    renderAt('/dashboard/hr/employees?paired=true');
    expect(await screen.findByText('No employees found')).toBeInTheDocument();
    expect(screen.queryByText('Get started with HR')).not.toBeInTheDocument();
  });
});

describe('Attendance app health banner (R10.5)', () => {
  it('names the shop, the rate as a percentage and the failed count', async () => {
    signIn(['VIEW_EMPLOYEES', 'VIEW_ATTENDANCE']);
    pairingApi.health.mockResolvedValue({ alerts: [ALERT] });
    renderAt('/dashboard/hr/employees');

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent('Main Street Stores');
    expect(banner).toHaveTextContent('6.3%');
    expect(banner).toHaveTextContent('2 failed punches of 32');
    expect(pairingApi.health).toHaveBeenCalledTimes(1);
  });

  it('falls back to the shop id when the shop is not in the session', async () => {
    signIn(['VIEW_EMPLOYEES', 'VIEW_ATTENDANCE']);
    pairingApi.health.mockResolvedValue({ alerts: [{ ...ALERT, shopId: 'shop-9' }] });
    renderAt('/dashboard/hr/employees');
    expect(await screen.findByRole('alert')).toHaveTextContent('Shop shop-9');
  });

  it('renders nothing when there are no alerts', async () => {
    signIn(['VIEW_EMPLOYEES', 'VIEW_ATTENDANCE']);
    renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });
    await waitFor(() => expect(pairingApi.health).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('is hidden and never asked for without VIEW_ATTENDANCE', async () => {
    signIn(['VIEW_EMPLOYEES']);
    pairingApi.health.mockResolvedValue({ alerts: [ALERT] });
    renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });
    expect(pairingApi.health).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('appHealthAlertText', () => {
  it('formats the rate with one decimal and the counts', () => {
    expect(formatFailureRate(0.0101)).toBe('1.0%');
    expect(formatFailureRate(0.25)).toBe('25.0%');
    expect(appHealthAlertText({ ...ALERT, failed: 1, attempts: 20, rate: 0.05 }, 'Corner')).toBe(
      'Corner: 5.0% of Attendance app punches could not be verified in the last hour (1 failed punch of 20).',
    );
  });
});

// Worker-app 10.2: the Join requests tab (R4.1).
describe('EmployeesPage — Join requests tab (worker-app R4.1)', () => {
  it('shows "Join requests (N)" next to Employees for ADD_EDIT_EMPLOYEES and opens it from ?tab=', async () => {
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?tab=join-requests');
    expect(await screen.findByRole('tab', { name: 'Join requests (2)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Employees' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(await screen.findByRole('table', { name: 'Join requests' })).toBeInTheDocument();
    expect(joinRequestsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING' }),
    );
  });

  it('keeps the employees list as the first tab and switches with the URL', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    const router = renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });
    await user.click(await screen.findByRole('tab', { name: 'Join requests (2)' }));
    expect(router.state.location.search).toBe('?tab=join-requests');
    expect(screen.queryByRole('button', { name: 'Ravi Kumar' })).not.toBeInTheDocument();
  });

  it('shows neither the tab nor the count without ADD_EDIT_EMPLOYEES, even with ?tab=', async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?tab=join-requests');
    await screen.findByRole('button', { name: 'Ravi Kumar' });
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByText(/Join requests/)).not.toBeInTheDocument();
    expect(joinRequestsApi.list).not.toHaveBeenCalled();
  });
});

// team-app-fixes R10.3: workers' name/phone changes wait on a third tab.
describe('EmployeesPage — Profile changes tab (team-app-fixes R10.3)', () => {
  const CHANGE: ProfileChangeRequestResponse = {
    id: 'pc1',
    employeeId: 'e1',
    employeeCode: 'EMP-e1',
    employeeName: 'Ravi Kumar',
    requested: { name: 'Ravi K', phone: '9876543210' },
    before: { name: 'Ravi Kumar', phone: '9876543210' },
    status: 'PENDING',
    createdAt: '2026-12-20T05:30:00Z',
  };

  it('shows "Profile changes (N)", opens from ?tab= and lists before → after', async () => {
    profileChangesApi.list.mockResolvedValue([CHANGE]);
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?tab=profile-changes');
    expect(await screen.findByRole('tab', { name: 'Profile changes (1)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const table = await screen.findByRole('table', { name: 'Profile changes' });
    const row = within(table).getAllByRole('row')[1];
    // The arrow is hidden from screen readers, which hear "changes to".
    expect(row).toHaveTextContent(/Ravi Kumar → changes to Ravi K/);
    // An unchanged phone is shown once, without an arrow.
    expect(within(row).getAllByText('9876543210')).toHaveLength(1);
    expect(screen.getByText('1 waiting')).toBeInTheDocument();
    expect(profileChangesApi.list).toHaveBeenCalledWith('PENDING');
  });

  it('approves a change with one click', async () => {
    const user = userEvent.setup();
    profileChangesApi.list.mockResolvedValue([CHANGE]);
    profileChangesApi.decide.mockResolvedValue({ ...CHANGE, status: 'APPROVED' });
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?tab=profile-changes');
    await user.click(await screen.findByRole('button', { name: 'Approve change for Ravi Kumar' }));
    await waitFor(() =>
      expect(profileChangesApi.decide).toHaveBeenCalledWith('pc1', 'approve', { note: null }),
    );
  });

  it('rejects with the reason the worker will see', async () => {
    const user = userEvent.setup();
    profileChangesApi.list.mockResolvedValue([CHANGE]);
    profileChangesApi.decide.mockResolvedValue({ ...CHANGE, status: 'REJECTED' });
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?tab=profile-changes');
    await user.click(await screen.findByRole('button', { name: 'Reject change for Ravi Kumar' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Reason (optional)'), 'Use your full name');
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() =>
      expect(profileChangesApi.decide).toHaveBeenCalledWith('pc1', 'reject', {
        note: 'Use your full name',
      }),
    );
  });

  it('reloads the list when the change was already handled', async () => {
    const user = userEvent.setup();
    profileChangesApi.list.mockResolvedValue([CHANGE]);
    profileChangesApi.decide.mockRejectedValue(new Error('This request was already handled'));
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?tab=profile-changes');
    await user.click(await screen.findByRole('button', { name: 'Approve change for Ravi Kumar' }));
    await waitFor(() =>
      expect(
        profileChangesApi.list.mock.calls.filter(([s]) => s === 'PENDING').length,
      ).toBeGreaterThan(1),
    );
  });

  it('does not read profile changes without ADD_EDIT_EMPLOYEES', async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderAt('/dashboard/hr/employees?tab=profile-changes');
    await screen.findByRole('button', { name: 'Ravi Kumar' });
    expect(screen.queryByText(/Profile changes/)).not.toBeInTheDocument();
    expect(profileChangesApi.list).not.toHaveBeenCalled();
  });
});

describe('EmployeesPage — shifts (employee-shifts S4.2, D7, D8)', () => {
  const ON_SHIFT = employee({
    id: 'e1',
    name: 'Ravi Kumar',
    hoursSource: 'SHIFT',
    shiftToday: { id: 'm', name: 'Morning' },
  });
  const OWN = employee({
    id: 'e2',
    name: 'Sita Devi',
    hoursSource: 'OWN',
    workStart: '10:00',
    workEnd: '18:00',
  });
  const SHOP_HOURS = employee({ id: 'e3', name: 'Mohan Lal', hoursSource: 'SHOP' });

  it('shows the Shift column: the shift name, Own hours or Shop hours', async () => {
    employeesApi.list.mockResolvedValue(page([ON_SHIFT, OWN, SHOP_HOURS]));
    signIn(['VIEW_EMPLOYEES']);
    renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });

    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    const col = headers.indexOf('Shift');
    expect(within(rowOf('Ravi Kumar')).getAllByRole('cell')[col]).toHaveTextContent('Morning');
    expect(within(rowOf('Sita Devi')).getAllByRole('cell')[col]).toHaveTextContent('Own hours');
    expect(within(rowOf('Mohan Lal')).getAllByRole('cell')[col]).toHaveTextContent('Shop hours');
    // no checkboxes without ADD_EDIT_EMPLOYEES
    expect(screen.queryByLabelText('Select all on this page')).toBeNull();
    expect(screen.queryByRole('button', { name: /Assign shift/ })).toBeNull();
  });

  it('assigns a shift to the selected people and says how many had own hours', async () => {
    const user = userEvent.setup();
    employeesApi.list.mockResolvedValue(page([ON_SHIFT, OWN, SHOP_HOURS]));
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });

    expect(screen.getByRole('button', { name: 'Assign shift' })).toBeDisabled();
    await user.click(screen.getByLabelText('Select Sita Devi'));
    await user.click(screen.getByLabelText('Select Mohan Lal'));
    await user.click(screen.getByRole('button', { name: 'Assign shift (2)' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/1 of 2 people have own hours/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('option', { name: /Morning/ }));
    fireEvent.change(within(dialog).getByLabelText('From'), {
      target: { value: '2027-01-04' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Assign shift' }));

    await waitFor(() =>
      expect(employeesApi.changeShifts).toHaveBeenCalledWith({
        employeeIds: ['e2', 'e3'],
        shiftId: 'm',
        from: '2027-01-04',
      }),
    );
  });

  it('selects every current person on the page at once, and Shop hours sends no shift', async () => {
    const user = userEvent.setup();
    const gone = employee({ id: 'e9', name: 'Gone Person', status: 'EXITED' });
    employeesApi.list.mockResolvedValue(page([ON_SHIFT, SHOP_HOURS, gone]));
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });

    expect(screen.queryByLabelText('Select Gone Person')).toBeNull();
    await user.click(screen.getByLabelText('Select all on this page'));
    await user.click(screen.getByRole('button', { name: 'Assign shift (2)' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('option', { name: 'Shop hours' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign shift' }));

    await waitFor(() =>
      expect(employeesApi.changeShifts).toHaveBeenCalledWith(
        expect.objectContaining({ employeeIds: ['e1', 'e3'], shiftId: null }),
      ),
    );
  });
});

describe('Add employee when the plan is full', () => {
  const FULL = 'Your plan covers 3 staff. Add extra staff to add more people.';

  async function addSomeone() {
    employeesApi.create.mockRejectedValue(
      new ApiError(FULL, {
        status: 402,
        code: 'HR_STAFF_LIMIT_REACHED',
        details: { staffLimit: 3, staffCount: 3 },
      }),
    );
    const router = renderAt('/dashboard/hr/employees');
    await userEvent.click(await screen.findByRole('button', { name: 'Add employee' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Asha' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(FULL);
    return { router, dialog };
  }

  it('shows the message and opens Payment for a login that may pay', async () => {
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES'], true);
    const notifyError = vi.spyOn(useNotify, 'error');
    const { router, dialog } = await addSomeone();
    // The form scrolls, so the alert at its top can be out of sight.
    expect(notifyError).toHaveBeenCalledWith(FULL);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Buy extra staff' }));
    expect(router.state.location.pathname + router.state.location.search).toBe(
      EXTRA_STAFF_PAYMENT_PATH,
    );
  });

  it('says to ask the owner when the login may not pay', async () => {
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    const { dialog } = await addSomeone();
    expect(within(dialog).getByText('Ask the owner to buy extra staff.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Buy extra staff' })).toBeNull();
  });
});
