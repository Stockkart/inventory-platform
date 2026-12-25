import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import { useAuthStore, useShopAccessStore } from '@inventory-platform/session';
import { todayIso, type EmployeeResponse } from '@inventory-platform/hr/types';
import { EmployeeDetailPage } from '../pages/EmployeeDetailPage';
import { EmployeesPage } from '../pages/EmployeesPage';

const employeesApi = vi.hoisted(() => ({
  list: vi.fn(),
  designations: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  addSalaryRevision: vi.fn(),
  exit: vi.fn(),
  linkableLogins: vi.fn(),
}));
const settingsApi = vi.hoisted(() => ({ getSetupStatus: vi.fn(), getSettings: vi.fn() }));
// The detail page renders `EmployeePairingCard` (R2.1); its own tests live in
// EmployeePairingCard.test.tsx — here the pairing state just has to answer, not hit the network.
const pairingApi = vi.hoisted(() => ({ state: vi.fn(), createCode: vi.fn(), unpair: vi.fn() }));
// Worker-app: "Request profile details" (R8.7) and the Join requests tab count (R4.1).
const joinRequestsApi = vi.hoisted(() => ({ list: vi.fn(), requestProfile: vi.fn() }));
// Anyone with ADD_EDIT_EMPLOYEES gets the HR inbox (R10.5); keep its polls off the network.
const meApi = vi.hoisted(() => ({
  notifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));
vi.mock('../api/employees.api', () => ({ employeesApi }));
vi.mock('../api/me.api', () => ({ meApi }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: settingsApi }));
vi.mock('../api/pairing.api', () => ({ pairingApi }));
vi.mock('../api/join-requests.api', () => ({ joinRequestsApi }));
const profileChangesApi = vi.hoisted(() => ({ list: vi.fn(), decide: vi.fn() }));
vi.mock('../api/profile-changes.api', () => ({ profileChangesApi }));

const SHOP = 'shop-1';

function signIn(permissions: HrPermission[], { owner = false, userId = 'u1' } = {}) {
  useAuthStore.setState({ user: { shopId: SHOP, userId } } as never);
  useShopAccessStore.setState({
    byShopId: {
      [SHOP]: {
        owner,
        modules: { hr: true },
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
      { path: '/dashboard/hr/employees/:employeeId', element: <EmployeeDetailPage /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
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
  salaryRevisions: [{ effectiveFrom: '2026-01', payType: 'MONTHLY', amount: 14500 }],
  paymentMethod: 'UPI',
  upiId: 'ravi@okaxis',
  payHidden: false,
  revision: 1,
};

const page = (items: EmployeeResponse[]) => ({
  items,
  page: { page: 0, size: 20, totalItems: items.length, totalPages: 1 },
});

beforeEach(() => {
  employeesApi.list.mockResolvedValue(page([RAVI]));
  employeesApi.designations.mockResolvedValue(['Helper', 'Cook']);
  employeesApi.linkableLogins.mockResolvedValue([]);
  pairingApi.state.mockResolvedValue({ state: 'NOT_PAIRED' });
  meApi.notifications.mockResolvedValue({ items: [], cursor: null });
  profileChangesApi.list.mockResolvedValue([]);
  joinRequestsApi.list.mockResolvedValue({
    items: [],
    pendingCount: 0,
    page: { page: 0, size: 20, totalItems: 0, totalPages: 0 },
  });
  settingsApi.getSettings.mockResolvedValue({ saved: true, revision: 1, salaryStructure: null });
  settingsApi.getSetupStatus.mockResolvedValue({
    settingsSaved: true,
    employeeCount: 1,
    attendanceMarked: false,
  });
});

afterEach(() => {
  vi.clearAllMocks();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

describe('EmployeesPage', () => {
  it('searches and filters by status and designation', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES']);
    renderAt('/dashboard/hr/employees');

    expect(await screen.findByRole('button', { name: 'Ravi Kumar' })).toBeInTheDocument();
    expect(employeesApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'ACTIVE', page: 0, size: 20 }),
    );

    await user.type(screen.getByPlaceholderText('Search by name, code or phone'), 'ravi');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() =>
      expect(employeesApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'ravi' })),
    );

    await user.click(screen.getByRole('button', { name: /Status\s*:\s*Active/ }));
    await user.click(screen.getByRole('option', { name: 'Exited' }));
    await waitFor(() =>
      expect(employeesApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'ravi', status: 'EXITED' }),
      ),
    );

    await user.click(screen.getByRole('button', { name: /^Designation/ }));
    await user.click(await screen.findByRole('option', { name: 'Cook' }));
    await waitFor(() =>
      expect(employeesApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ designation: 'Cook', status: 'EXITED' }),
      ),
    );
  });

  it('hides Add employee without ADD_EDIT_EMPLOYEES', async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderAt('/dashboard/hr/employees');
    await screen.findByRole('button', { name: 'Ravi Kumar' });
    expect(screen.queryByRole('button', { name: 'Add employee' })).not.toBeInTheDocument();
  });

  it('shows the get-started guide when the shop has no employees', async () => {
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    employeesApi.list.mockResolvedValue(page([]));
    settingsApi.getSetupStatus.mockResolvedValue({
      settingsSaved: false,
      employeeCount: 0,
      attendanceMarked: false,
    });
    renderAt('/dashboard/hr/employees');
    expect(await screen.findByText('Get started with HR')).toBeInTheDocument();
    const steps = screen.getByRole('list', { name: 'HR set-up steps' });
    expect(within(steps).getAllByRole('listitem')).toHaveLength(3);
    expect(within(steps).getByRole('button', { name: 'Open HR settings' })).toBeInTheDocument();
  });

  it('checks IFSC like the backend before sending', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES', 'VIEW_SALARIES']);
    renderAt('/dashboard/hr/employees');

    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    await user.type(screen.getByLabelText(/^Name/), 'Sita');
    await user.click(screen.getByRole('button', { name: 'Bank transfer' }));
    await user.type(screen.getByLabelText('Bank account number'), '123456789');
    await user.type(screen.getByLabelText('IFSC'), 'hdfc1234');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(
      await screen.findByText('IFSC must have 11 characters like ABCD0123456'),
    ).toBeInTheDocument();
    expect(employeesApi.create).not.toHaveBeenCalled();
  });
});

describe('EmployeesPage join date', () => {
  it('starts the Add form at today and requires a join date', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    renderAt('/dashboard/hr/employees');

    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    const joinDate = screen.getByLabelText(/^Join date/);
    expect(joinDate).toHaveValue(todayIso());
    await user.type(screen.getByLabelText(/^Name/), 'Sita');
    await user.clear(joinDate);
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(await screen.findByText('Join date is required')).toBeInTheDocument();
    expect(employeesApi.create).not.toHaveBeenCalled();
  });
});

describe('EmployeeDetailPage', () => {
  it('has no Salary tab without VIEW_SALARIES', async () => {
    signIn(['VIEW_EMPLOYEES']);
    employeesApi.get.mockResolvedValue({
      ...RAVI,
      payHidden: true,
      payType: null,
      salaryAmount: null,
      salaryRevisions: null,
      paymentMethod: null,
      upiId: 'ra***@okaxis',
    });
    renderAt('/dashboard/hr/employees/e1');

    expect(await screen.findByRole('tab', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Salary' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Pay this month/)).not.toBeInTheDocument();
    // Masked value shown exactly as the server sent it.
    expect(screen.getByText('UPI ra***@okaxis')).toBeInTheDocument();
  });

  it('shows the Salary tab with VIEW_SALARIES and lists revisions in ₹', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES']);
    employeesApi.get.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('tab', { name: 'Salary' }));
    const history = screen.getByRole('table', { name: 'Salary history' });
    expect(within(history).getByText('January 2026')).toBeInTheDocument();
    expect(within(history).getByText('₹14,500.00')).toBeInTheDocument();
  });

  it('a yearly CTC shows the month it pays, and saves with no split of its own', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES', 'ADD_EDIT_EMPLOYEES']);
    employeesApi.get.mockResolvedValue(RAVI);
    employeesApi.addSalaryRevision.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('tab', { name: 'Salary' }));
    await user.click(screen.getByRole('button', { name: 'Change salary from month' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Yearly CTC' }));
    await user.type(within(dialog).getByLabelText('CTC per year (₹)'), '360000');
    expect(within(dialog).getByRole('status')).toHaveTextContent('= ₹30,000.00 a month (CTC ÷ 12)');
    expect(within(dialog).getByText(/pays salaries as one amount/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Save new pay' }));
    await waitFor(() => expect(employeesApi.addSalaryRevision).toHaveBeenCalledTimes(1));
    expect(employeesApi.addSalaryRevision.mock.calls[0][1]).toMatchObject({
      payType: 'ANNUAL',
      amount: 360000,
      structure: null,
    });
  });

  it('with PF on, a yearly CTC shows the month after the employer PF', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES', 'ADD_EDIT_EMPLOYEES']);
    settingsApi.getSettings.mockResolvedValue({
      saved: true,
      revision: 1,
      salaryStructure: null,
      statutory: { pfEnabled: true, esiEnabled: false, ptEnabled: false, ptState: null },
    });
    employeesApi.get.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('tab', { name: 'Salary' }));
    await user.click(screen.getByRole('button', { name: 'Change salary from month' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Yearly CTC' }));
    await user.type(within(dialog).getByLabelText('CTC per year (₹)'), '360000');
    expect(await within(dialog).findByRole('status')).toHaveTextContent(
      '= ₹27,000.00 a month: CTC ÷ 12 is ₹30,000.00, less your PF ₹3,000.00.',
    );
  });

  it('gives one person their own split, and shows it in the history (S3)', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES', 'ADD_EDIT_EMPLOYEES']);
    settingsApi.getSettings.mockResolvedValue({
      saved: true,
      revision: 1,
      salaryStructure: { enabled: true, basicPercent: 50, hraPercent: 0, allowances: [] },
    });
    employeesApi.get.mockResolvedValue({
      ...RAVI,
      salaryRevisions: [
        { effectiveFrom: '2026-01', payType: 'MONTHLY', amount: 14500 },
        {
          effectiveFrom: '2026-02',
          payType: 'MONTHLY',
          amount: 15000,
          structure: {
            basicPercent: 40,
            hraPercent: 50,
            allowances: [{ name: 'Food', amount: 500 }],
          },
        },
      ],
    });
    employeesApi.addSalaryRevision.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('tab', { name: 'Salary' }));
    const history = screen.getByRole('table', { name: 'Salary history' });
    expect(within(history).getByText('Own: Basic 40%, HRA 50%, 1 allowance')).toBeInTheDocument();
    expect(await within(history).findByText("Shop's split")).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Change salary from month' }));
    const dialog = await screen.findByRole('dialog');
    // the newest pay has its own split, so the form starts from it
    expect(within(dialog).getByLabelText('Give this person their own split')).toBeChecked();
    await user.type(within(dialog).getByLabelText('Salary per month (₹)'), '20000');
    const split = within(dialog).getByRole('table', { name: 'Salary split' });
    expect(within(split).getByText('₹8,000.00')).toBeInTheDocument();
    expect(within(split).getByText('₹4,000.00')).toBeInTheDocument();
    expect(within(split).getByText('₹7,500.00')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Save new pay' }));
    await waitFor(() => expect(employeesApi.addSalaryRevision).toHaveBeenCalledTimes(1));
    expect(employeesApi.addSalaryRevision.mock.calls[0][1]).toMatchObject({
      payType: 'MONTHLY',
      amount: 20000,
      structure: { basicPercent: 40, hraPercent: 50, allowances: [{ name: 'Food', amount: 500 }] },
    });
  });

  it("refuses an own split that doesn't fit the salary", async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES', 'ADD_EDIT_EMPLOYEES']);
    employeesApi.get.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('tab', { name: 'Salary' }));
    await user.click(screen.getByRole('button', { name: 'Change salary from month' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText('Give this person their own split'));
    await user.click(within(dialog).getByRole('button', { name: 'Add allowance' }));
    await user.type(within(dialog).getByLabelText('Name'), 'Food');
    await user.type(within(dialog).getByLabelText('Amount (₹)'), '9000');
    await user.type(within(dialog).getByLabelText('Salary per month (₹)'), '15000');
    await user.click(within(dialog).getByRole('button', { name: 'Save new pay' }));

    expect(
      await within(dialog).findByText(
        "Basic, HRA and the allowances come to more than the month's salary",
      ),
    ).toBeInTheDocument();
    expect(employeesApi.addSalaryRevision).not.toHaveBeenCalled();
  });

  it('a daily wage cannot be split', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES', 'ADD_EDIT_EMPLOYEES']);
    employeesApi.get.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('tab', { name: 'Salary' }));
    await user.click(screen.getByRole('button', { name: 'Change salary from month' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Daily wage' }));
    expect(within(dialog).queryByLabelText('Give this person their own split')).toBeNull();
  });

  it('still hides salary when the server withheld pay, even with VIEW_SALARIES', async () => {
    signIn(['VIEW_EMPLOYEES', 'VIEW_SALARIES']);
    employeesApi.get.mockResolvedValue({ ...RAVI, payHidden: true });
    renderAt('/dashboard/hr/employees/e1');
    await screen.findByRole('tab', { name: 'Profile' });
    expect(screen.queryByRole('tab', { name: 'Salary' })).not.toBeInTheDocument();
  });

  it('linking a login sends the full record back with revision and payment details', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES', 'VIEW_SALARIES']);
    employeesApi.get.mockResolvedValue(RAVI);
    employeesApi.linkableLogins.mockResolvedValue([
      { userId: 'u9', name: 'Ravi K', role: 'CASHIER', linkedEmployeeId: null },
      { userId: 'u8', name: 'Taken', role: 'MANAGER', linkedEmployeeId: 'e2' },
    ]);
    employeesApi.update.mockResolvedValue({ ...RAVI, userId: 'u9', revision: 2 });
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('button', { name: /Login\s*:\s*Not linked/ }));
    expect(screen.queryByRole('option', { name: /Taken/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: /Ravi K/ }));

    await waitFor(() => expect(employeesApi.update).toHaveBeenCalledTimes(1));
    expect(employeesApi.update.mock.calls[0][0]).toBe('e1');
    expect(employeesApi.update.mock.calls[0][1]).toMatchObject({
      userId: 'u9',
      revision: 1,
      code: 'EMP-001',
      paymentMethod: 'UPI',
      upiId: 'ravi@okaxis',
    });
  });
  it('without VIEW_SALARIES shows the link read-only, keeps the email and sends both back', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    const stored = {
      ...RAVI,
      payHidden: true,
      paymentMethod: null,
      upiId: 'ra***@okaxis',
      email: 'ravi@example.com',
      userId: 'u9',
    };
    employeesApi.get.mockResolvedValue(stored);
    employeesApi.linkableLogins.mockResolvedValue([
      { userId: 'u9', name: 'Ravi K', role: 'CASHIER', linkedEmployeeId: 'e1' },
    ]);
    employeesApi.update.mockResolvedValue({ ...stored, name: 'Ravi Kumar S', revision: 2 });
    renderAt('/dashboard/hr/employees/e1');

    expect(await screen.findByText('Linked to Ravi K')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Login\s*:/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    const email = screen.getByLabelText('Email');
    expect(email).toHaveAttribute('readonly');
    await user.type(email, 'x');
    expect(email).toHaveValue('ravi@example.com');
    await user.type(screen.getByLabelText(/^Name/), ' S');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(employeesApi.update).toHaveBeenCalledTimes(1));
    expect(employeesApi.update.mock.calls[0][1]).toMatchObject({
      name: 'Ravi Kumar S',
      userId: 'u9',
      email: 'ravi@example.com',
      paymentMethod: null,
      upiId: null,
    });
  });

  it('lists your own login in the picker only for the owner', async () => {
    const user = userEvent.setup();
    const logins = [
      { userId: 'u1', name: 'Me', role: 'MANAGER', linkedEmployeeId: null },
      { userId: 'u9', name: 'Ravi K', role: 'CASHIER', linkedEmployeeId: null },
    ];
    employeesApi.get.mockResolvedValue(RAVI);
    employeesApi.linkableLogins.mockResolvedValue(logins);

    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES', 'VIEW_SALARIES'], { userId: 'u1' });
    renderAt('/dashboard/hr/employees/e1');
    await user.click(await screen.findByRole('button', { name: /Login\s*:\s*Not linked/ }));
    expect(screen.getByRole('option', { name: /Ravi K/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /^Me/ })).not.toBeInTheDocument();
    cleanup();

    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES', 'VIEW_SALARIES'], {
      owner: true,
      userId: 'u1',
    });
    renderAt('/dashboard/hr/employees/e1');
    await user.click(await screen.findByRole('button', { name: /Login\s*:\s*Not linked/ }));
    expect(screen.getByRole('option', { name: /^Me/ })).toBeInTheDocument();
  });
});

describe('Add from your team (run F9)', () => {
  const LOGINS = [
    { userId: 'u1', name: 'Me', role: 'MANAGER', linkedEmployeeId: null },
    {
      userId: 'u9',
      name: 'Sita Devi',
      role: 'CASHIER',
      linkedEmployeeId: null,
      email: 'sita@example.com',
      phone: '9123456780',
    },
    { userId: 'u8', name: 'Taken', role: 'CASHIER', linkedEmployeeId: 'e1' },
    { userId: 'u7', name: 'Mohan', role: 'HELPER', linkedEmployeeId: null },
  ];
  const LINKER: HrPermission[] = ['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES', 'VIEW_SALARIES'];

  it('lists only logins that are not an employee yet, without your own', async () => {
    const user = userEvent.setup();
    signIn(LINKER, { userId: 'u1' });
    employeesApi.linkableLogins.mockResolvedValue(LOGINS);
    renderAt('/dashboard/hr/employees');

    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    await user.click(
      await screen.findByRole('button', {
        name: /Add from your team\s*:\s*New person \(no login\)/,
      }),
    );
    const options = within(screen.getByRole('listbox', { name: 'Add from your team' }))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(options).toEqual([
      'New person (no login)',
      expect.stringMatching(/^Sita Devi/),
      expect.stringMatching(/^Mohan/),
    ]);
  });

  it('fills in name, phone and email, keeps them editable and creates the employee linked', async () => {
    const user = userEvent.setup();
    signIn(LINKER, { userId: 'u1' });
    employeesApi.linkableLogins.mockResolvedValue(LOGINS);
    employeesApi.create.mockResolvedValue({ ...RAVI, id: 'e5', name: 'Sita D', code: 'EMP-005' });
    renderAt('/dashboard/hr/employees');

    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    await user.click(await screen.findByRole('button', { name: /^Add from your team/ }));
    await user.click(screen.getByRole('option', { name: /Sita Devi/ }));

    expect(screen.getByLabelText(/^Name/)).toHaveValue('Sita Devi');
    expect(screen.getByLabelText('Phone')).toHaveValue('9123456780');
    expect(screen.getByLabelText('Email')).toHaveValue('sita@example.com');
    expect(
      screen.getByRole('button', { name: /Add from your team\s*:\s*Sita Devi/ }),
    ).toBeInTheDocument();

    const name = screen.getByLabelText(/^Name/);
    await user.clear(name);
    await user.type(name, 'Sita D');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(employeesApi.create).toHaveBeenCalledTimes(1));
    expect(employeesApi.create.mock.calls[0][0]).toMatchObject({
      name: 'Sita D',
      phone: '9123456780',
      email: 'sita@example.com',
      userId: 'u9',
    });
  });

  it('going back to "New person" clears what the login filled in and sends no link', async () => {
    const user = userEvent.setup();
    signIn(LINKER, { userId: 'u1' });
    employeesApi.linkableLogins.mockResolvedValue(LOGINS);
    employeesApi.create.mockResolvedValue({ ...RAVI, id: 'e5' });
    renderAt('/dashboard/hr/employees');

    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    await user.click(await screen.findByRole('button', { name: /^Add from your team/ }));
    await user.click(screen.getByRole('option', { name: /Sita Devi/ }));
    await user.click(screen.getByRole('button', { name: /^Add from your team/ }));
    await user.click(screen.getByRole('option', { name: 'New person (no login)' }));

    expect(screen.getByLabelText(/^Name/)).toHaveValue('');
    expect(screen.getByLabelText('Email')).toHaveValue('');
    await user.type(screen.getByLabelText(/^Name/), 'Gopal');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(employeesApi.create).toHaveBeenCalledTimes(1));
    expect(employeesApi.create.mock.calls[0][0]).toMatchObject({ name: 'Gopal', userId: null });
  });

  it('lists your own login for the owner', async () => {
    const user = userEvent.setup();
    signIn(LINKER, { owner: true, userId: 'u1' });
    employeesApi.linkableLogins.mockResolvedValue(LOGINS);
    renderAt('/dashboard/hr/employees');

    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    await user.click(await screen.findByRole('button', { name: /^Add from your team/ }));
    expect(screen.getByRole('option', { name: /^Me/ })).toBeInTheDocument();
  });

  it('is hidden without VIEW_SALARIES and the logins are not even asked for', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    employeesApi.linkableLogins.mockResolvedValue(LOGINS);
    employeesApi.create.mockResolvedValue({ ...RAVI, id: 'e5' });
    renderAt('/dashboard/hr/employees');

    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    expect(screen.getByLabelText(/^Name/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Add from your team/ })).not.toBeInTheDocument();
    expect(employeesApi.linkableLogins).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/^Name/), 'Gopal');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(employeesApi.create).toHaveBeenCalledTimes(1));
    expect(employeesApi.create.mock.calls[0][0].userId).toBeNull();
  });
});

describe('links and back links (run F9)', () => {
  it('shows employee names as links that open the employee', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES']);
    employeesApi.get.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees');

    const link = await screen.findByRole('button', { name: 'Ravi Kumar' });
    expect(link.className).toMatch(/linkButton/);
    link.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('tab', { name: 'Profile' })).toBeInTheDocument();
    expect(employeesApi.get).toHaveBeenCalledWith('e1');
  });

  it('has "← All employees" at the top of the employee page, back to the list', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES']);
    employeesApi.get.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await screen.findByRole('tab', { name: 'Profile' });
    const buttons = screen.getAllByRole('button');
    const back = screen.getByRole('button', { name: '← All employees' });
    // First control on the page (top-left), before the inbox and the tabs.
    expect(buttons[0]).toBe(back);
    await user.click(back);
    expect(await screen.findByRole('button', { name: 'Ravi Kumar' })).toBeInTheDocument();
  });
});

describe('Request profile details (worker-app R8.7)', () => {
  const LINKED = { ...RAVI, userId: 'u9' };

  it('asks the server and then shows when it was requested, as an Indian calendar day', async () => {
    const user = userEvent.setup();
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    // 20:30 UTC on 11 May is 12 May in Asia/Kolkata.
    const requested = { ...LINKED, profileRequestedAt: '2026-05-11T20:30:00Z' };
    // The server answers with the flag set and keeps it on later reads (the save invalidates
    // the shop's queries, so the detail is fetched again).
    employeesApi.get.mockResolvedValueOnce(LINKED).mockResolvedValue(requested);
    joinRequestsApi.requestProfile.mockResolvedValue(requested);
    renderAt('/dashboard/hr/employees/e1');

    await user.click(await screen.findByRole('button', { name: 'Request profile details' }));
    await waitFor(() => expect(joinRequestsApi.requestProfile).toHaveBeenCalledWith('e1'));
    expect(await screen.findByText('Requested on 12 May 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request profile details' })).toBeNull();
  });

  it('shows the requested-on line instead of the button when already asked', async () => {
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    employeesApi.get.mockResolvedValue({ ...LINKED, profileRequestedAt: '2026-05-12T04:00:00Z' });
    renderAt('/dashboard/hr/employees/e1');

    expect(await screen.findByText('Requested on 12 May 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request profile details' })).toBeNull();
  });

  it('is hidden without ADD_EDIT_EMPLOYEES', async () => {
    signIn(['VIEW_EMPLOYEES']);
    employeesApi.get.mockResolvedValue(LINKED);
    renderAt('/dashboard/hr/employees/e1');

    await screen.findByRole('tab', { name: 'Profile' });
    expect(screen.queryByRole('button', { name: 'Request profile details' })).toBeNull();
    expect(screen.queryByText('Profile details')).toBeNull();
  });

  it('is hidden when the employee has no linked login', async () => {
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES']);
    employeesApi.get.mockResolvedValue(RAVI);
    renderAt('/dashboard/hr/employees/e1');

    await screen.findByRole('tab', { name: 'Profile' });
    expect(screen.queryByRole('button', { name: 'Request profile details' })).toBeNull();
    expect(screen.queryByText('Profile details')).toBeNull();
  });
});
