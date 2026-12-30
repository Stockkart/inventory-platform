import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import { useAuthStore, useNotify, useShopAccessStore } from '@inventory-platform/session';
import {
  currentMonth,
  cycleRange,
  formatDateRange,
  type HrSettingsResponse,
} from '@inventory-platform/hr/types';
import { HrSettingsSection } from './HrSettingsSection';

const api = vi.hoisted(() => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
  getSetupStatus: vi.fn(),
  getRolePermissions: vi.fn(),
  updateRolePermissions: vi.fn(),
  listHolidays: vi.fn(),
  createHoliday: vi.fn(),
  updateHoliday: vi.fn(),
  deleteHoliday: vi.fn(),
  listLeaveTypes: vi.fn(),
  createLeaveType: vi.fn(),
  updateLeaveType: vi.fn(),
  previewPayslip: vi.fn(),
}));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: api }));

const SHOP = 'shop-1';

const SETTINGS: HrSettingsResponse = {
  saved: true,
  currentWeeklyOffDays: ['SUNDAY'],
  workStart: '09:00',
  workEnd: '21:00',
  graceMinutes: 15,
  halfDayBelowHours: 4,
  overtimeEnabled: false,
  overtimeMultiplier: 1.5,
  perDayBasis: 'CALENDAR_DAYS',
  leaveYearStartMonth: 'JANUARY',
  revision: 2,
};

function signIn(permissions: HrPermission[], owner = false) {
  useAuthStore.setState({ user: { shopId: SHOP } } as never);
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

function renderSection(path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = (node: ReactNode) => (
    <QueryClientProvider client={client}>{node}</QueryClientProvider>
  );
  const router = createMemoryRouter([{ path: '/', element: wrap(<HrSettingsSection />) }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  api.getSettings.mockResolvedValue(SETTINGS);
  api.previewPayslip.mockResolvedValue('<html><head></head><body>Payslip</body></html>');
  api.listHolidays.mockResolvedValue([
    { id: 'h1', date: '2026-08-15', name: 'Independence Day', year: 2026 },
  ]);
  api.listLeaveTypes.mockResolvedValue([
    { id: 'l1', name: 'Casual', paid: true, yearlyQuotaDays: 12, active: true },
  ]);
  api.getRolePermissions.mockResolvedValue({
    roles: { ADMIN: [], MANAGER: [], CASHIER: [] },
    requires: {},
  });
});

afterEach(() => {
  vi.clearAllMocks();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

describe('HrSettingsSection', () => {
  it('is read-only without MANAGE_SETTINGS and hides the owner grid', async () => {
    signIn(['VIEW_EMPLOYEES']);
    renderSection();

    expect(
      await screen.findByText(/You can see these settings but not change them/),
    ).toBeInTheDocument();
    expect(await screen.findByText('Independence Day')).toBeInTheDocument();
    expect(screen.getByLabelText('Shop opens at')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sunday' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save days and hours' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add holidays' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add leave type' })).not.toBeInTheDocument();
    expect(screen.queryByText('Who can do what in HR')).not.toBeInTheDocument();
    expect(api.getRolePermissions).not.toHaveBeenCalled();
  });

  it('lets a settings manager save a partial update with the revision', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    api.updateSettings.mockResolvedValue({ ...SETTINGS, graceMinutes: 20, revision: 3 });
    renderSection();

    const grace = await screen.findByLabelText('Late after (grace minutes)');
    await user.clear(grace);
    await user.type(grace, '20');
    await user.click(screen.getByRole('button', { name: 'Save days and hours' }));

    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledTimes(1));
    const body = api.updateSettings.mock.calls[0][0];
    expect(body).toMatchObject({ graceMinutes: 20, revision: 2, weeklyOff: null });
  });

  it('sets the salary month start day with a live preview, 1 to 28 only', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    api.updateSettings.mockResolvedValue({ ...SETTINGS, payCycleStartDay: 26, revision: 3 });
    renderSection('/?hrSection=payroll');

    const day = await screen.findByLabelText('Salary month starts on day');
    expect(day).toHaveValue('1');
    const calendar = cycleRange(currentMonth(), 1);
    expect(
      screen.getByText(`This month's salary: ${formatDateRange(calendar.from, calendar.to)}`),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start one day earlier' })).toBeDisabled();

    await user.clear(day);
    await user.type(day, '29');
    expect(screen.getByText('Enter a day from 1 to 28.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save pay rules' }));
    expect(
      screen.getByText('Salary month start day must be a whole number from 1 to 28'),
    ).toBeInTheDocument();
    expect(api.updateSettings).not.toHaveBeenCalled();

    await user.clear(day);
    await user.type(day, '25');
    await user.click(screen.getByRole('button', { name: 'Start one day later' }));
    expect(day).toHaveValue('26');
    const cycle = cycleRange(currentMonth(), 26);
    expect(
      screen.getByText(`This month's salary: ${formatDateRange(cycle.from, cycle.to)}`),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save pay rules' }));
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledTimes(1));
    expect(api.updateSettings.mock.calls[0][0]).toMatchObject({ payCycleStartDay: 26 });
  });

  it('sets the reminder and review days, explains the cycle in words, and refuses out-of-range days', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    api.updateSettings.mockResolvedValue({ ...SETTINGS, lockReminderDays: 0, reviewDays: 5 });
    renderSection('/?hrSection=payroll');

    const remind = await screen.findByLabelText('Remind before attendance closes');
    const review = screen.getByLabelText('Payroll review window');
    // defaults when the shop never saved them
    expect(remind).toHaveValue('2');
    expect(review).toHaveValue('3');
    expect(screen.getByTestId('hr-cycle-sentence').textContent).toMatch(
      /^Attendance closes at the end of .+\. Reminder on .+\. Submit payroll by .+\. After the close, only people who run payroll can change that month\.$/,
    );

    await user.clear(review);
    await user.type(review, '11');
    await user.click(screen.getByRole('button', { name: 'Save pay rules' }));
    expect(screen.getByText('The payroll review must take from 1 to 10 days')).toBeInTheDocument();
    expect(api.updateSettings).not.toHaveBeenCalled();

    await user.clear(review);
    await user.type(review, '4');
    await user.click(screen.getByRole('button', { name: 'Payroll review window: one day more' }));
    expect(review).toHaveValue('5');
    await user.clear(remind);
    await user.type(remind, '0');
    expect(screen.getByTestId('hr-cycle-sentence').textContent).toContain('No reminder.');
    await user.click(screen.getByRole('button', { name: 'Save pay rules' }));
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledTimes(1));
    expect(api.updateSettings.mock.calls[0][0]).toMatchObject({
      lockReminderDays: 0,
      reviewDays: 5,
    });
  });

  it('shows the server refusal to change the start day as sent', async () => {
    const notifyError = vi.spyOn(useNotify, 'error');
    notifyError.mockClear();
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    const sent = 'The salary month start can be changed only before any payroll is finalised.';
    api.updateSettings.mockRejectedValue(new Error(sent));
    renderSection('/?hrSection=payroll');

    const day = await screen.findByLabelText('Salary month starts on day');
    await user.clear(day);
    await user.type(day, '26');
    await user.click(screen.getByRole('button', { name: 'Save pay rules' }));
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(sent));
  });

  it('warns before the leave year start changes', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    renderSection('/?hrSection=leave');

    await user.click(await screen.findByRole('button', { name: 'April' }));
    expect(screen.getByText(/moves every employee's leave balance/)).toBeInTheDocument();
  });

  it('splits the settings into Attendance, Leave and Payroll tabs kept in the URL', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    const router = renderSection();

    expect(
      await screen.findByRole('tab', { name: 'Attendance', selected: true }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Shop opens at')).toBeInTheDocument();
    expect(screen.queryByLabelText('Salary month starts on day')).not.toBeInTheDocument();
    // no Roles tab for anyone but the owner
    expect(screen.queryByRole('tab', { name: 'Roles' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Payroll' }));
    expect(screen.getByLabelText('Salary month starts on day')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Salary structure' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'PF, ESI and professional tax' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Payslip' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Shop opens at')).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?hrSection=payroll');

    await user.click(screen.getByRole('tab', { name: 'Leave' }));
    expect(screen.getByRole('button', { name: 'Save leave year' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?hrSection=leave');
  });

  it('shows the role grid to the owner', async () => {
    signIn(['MANAGE_SETTINGS'], true);
    renderSection('/?hrSection=roles');
    expect(await screen.findByText('Who can do what in HR')).toBeInTheDocument();
    expect(await screen.findByRole('checkbox', { name: 'Run payroll, Admin' })).toBeInTheDocument();
  });
});

describe('Break card (R14.1)', () => {
  it('sets a break and sends it as one breakTime object', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    api.updateSettings.mockResolvedValue({ ...SETTINGS, revision: 3 });
    renderSection();

    const start = await screen.findByLabelText('Break starts at');
    await user.type(start, '13:00');
    await user.type(screen.getByLabelText('Break length (minutes)'), '45');
    await user.type(screen.getByLabelText('Buffer (minutes)'), '10');
    await user.click(screen.getByRole('button', { name: 'Save days and hours' }));

    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledTimes(1));
    expect(api.updateSettings.mock.calls[0][0]).toMatchObject({
      breakTime: { breakStart: '13:00', breakMinutes: 45, breakBufferMinutes: 10 },
    });
  });

  it('"No break" clears it and sends {}; an unchanged break is not sent', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    const withBreak = { ...SETTINGS, breakStart: '13:00', breakMinutes: 45, breakBufferMinutes: 0 };
    api.getSettings.mockResolvedValue(withBreak);
    api.updateSettings.mockResolvedValue({ ...withBreak, revision: 3 });
    renderSection();

    expect(await screen.findByLabelText('Break starts at')).toHaveValue('13:00');
    await user.click(screen.getByRole('button', { name: 'Save days and hours' }));
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledTimes(1));
    expect(api.updateSettings.mock.calls[0][0].breakTime).toBeNull();

    await user.click(screen.getByRole('button', { name: 'No break' }));
    expect(screen.getByLabelText('Break starts at')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Save days and hours' }));
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledTimes(2));
    expect(api.updateSettings.mock.calls[1][0].breakTime).toEqual({});
  });

  it('refuses a break without a length, with the server message', async () => {
    const user = userEvent.setup();
    signIn(['MANAGE_SETTINGS']);
    renderSection();

    await user.type(await screen.findByLabelText('Break starts at'), '13:00');
    await user.click(screen.getByRole('button', { name: 'Save days and hours' }));
    expect(
      await screen.findByText('Break length must be between 5 and 180 minutes'),
    ).toBeInTheDocument();
    expect(api.updateSettings).not.toHaveBeenCalled();
  });
});
