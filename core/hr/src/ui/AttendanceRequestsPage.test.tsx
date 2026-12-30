// Feature: team-app-requests-notices R2.3. The manager's list of attendance requests: waiting
// count, approve with corrected times, reject with a note, server refusals in plain words, and
// a live refetch on the HR signal; night hours (employee-shifts S6.5).
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import {
  dispatchServerSignal,
  useAuthStore,
  useShopAccessStore,
} from '@inventory-platform/session';
import type { AttendanceRequestResponse } from '@inventory-platform/hr/types';
import { AttendanceRequestsPage } from '../pages/AttendanceRequestsPage';

const attendanceApi = vi.hoisted(() => ({ requests: vi.fn(), decideRequest: vi.fn() }));
vi.mock('../api/attendance.api', () => ({ attendanceApi }));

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
      <AttendanceRequestsPage />
    </QueryClientProvider>,
  );
}

const WAITING: AttendanceRequestResponse = {
  id: 'r1',
  employeeId: 'e1',
  employeeCode: 'EMP-001',
  employeeName: 'Asha',
  date: '2026-12-09',
  checkIn: '09:10',
  checkOut: '18:30',
  reason: 'NO_INTERNET',
  status: 'PENDING',
};

beforeEach(() => {
  attendanceApi.requests.mockResolvedValue({
    items: [WAITING],
    page: 0,
    size: 20,
    totalItems: 1,
    pending: 1,
  });
});

afterEach(() => {
  vi.clearAllMocks();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

describe('AttendanceRequestsPage', () => {
  it('needs permission to mark attendance', () => {
    signIn(['VIEW_ATTENDANCE']);
    renderPage();
    expect(screen.getByText(/permission to mark attendance/)).toBeInTheDocument();
    expect(attendanceApi.requests).not.toHaveBeenCalled();
  });

  it('lists waiting requests with the count and approves with corrected times', async () => {
    signIn(['VIEW_ATTENDANCE', 'MARK_ATTENDANCE']);
    attendanceApi.decideRequest.mockResolvedValue({ ...WAITING, status: 'APPROVED' });
    renderPage();

    const table = await screen.findByRole('table', { name: 'Attendance requests' });
    expect(await within(table).findByText('Asha')).toBeInTheDocument();
    expect(within(table).getByText('in 09:10 · out 18:30')).toBeInTheDocument();
    expect(within(table).getByText('No internet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Waiting (1)' })).toBeInTheDocument();
    expect(attendanceApi.requests).toHaveBeenCalledWith({ status: 'PENDING', page: 0, size: 20 });

    await userEvent.click(screen.getByRole('button', { name: /Approve Asha/ }));
    const checkIn = screen.getByLabelText('Check-in');
    await userEvent.clear(checkIn);
    await userEvent.type(checkIn, '09:15');
    await userEvent.click(screen.getByRole('button', { name: 'Approve and mark' }));
    await waitFor(() =>
      expect(attendanceApi.decideRequest).toHaveBeenCalledWith('r1', 'approve', {
        checkIn: '09:15',
        checkOut: '18:30',
        note: null,
      }),
    );
  });

  // employee-shifts S6.3, S6.5: for night hours a check-out earlier than the check-in is the next
  // morning, as on the manual mark form
  it('approves a night request with a check-out on the next morning', async () => {
    signIn(['MARK_ATTENDANCE']);
    const night: AttendanceRequestResponse = {
      ...WAITING,
      checkIn: '22:00',
      checkOut: '06:00',
      nextMorningBefore: '14:00',
    };
    attendanceApi.requests.mockResolvedValue({
      items: [night],
      page: 0,
      size: 20,
      totalItems: 1,
      pending: 1,
    });
    attendanceApi.decideRequest.mockResolvedValue({ ...night, status: 'APPROVED' });
    renderPage();

    expect(await screen.findByText('in 22:00 · out 06:00 (+1)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Approve Asha/ }));
    expect(
      screen.getByText(
        'Night shift: a time before 14:00, or a check-out earlier than the check-in, is the next morning.',
      ),
    ).toBeInTheDocument();
    const checkOut = screen.getByLabelText('Check-out');
    await userEvent.clear(checkOut);
    await userEvent.type(checkOut, '05:30');
    await userEvent.click(screen.getByRole('button', { name: 'Approve and mark' }));
    await waitFor(() =>
      expect(attendanceApi.decideRequest).toHaveBeenCalledWith('r1', 'approve', {
        checkIn: '22:00',
        checkOut: '05:30',
        note: null,
      }),
    );
  });

  it('still refuses a check-out earlier than the check-in for same-day hours', async () => {
    signIn(['MARK_ATTENDANCE']);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /Approve Asha/ }));
    expect(screen.queryByText(/Night shift/)).not.toBeInTheDocument();
    const checkOut = screen.getByLabelText('Check-out');
    await userEvent.clear(checkOut);
    await userEvent.type(checkOut, '08:00');
    await userEvent.click(screen.getByRole('button', { name: 'Approve and mark' }));
    expect(await screen.findByText('Check-out must be after check-in.')).toBeInTheDocument();
    expect(attendanceApi.decideRequest).not.toHaveBeenCalled();
  });

  it("rejects with a note and shows the server's refusal word for word", async () => {
    signIn(['MARK_ATTENDANCE']);
    attendanceApi.decideRequest.mockRejectedValue(
      new Error(
        'This day was already marked by hand. Change it on the attendance register instead',
      ),
    );
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /Reject Asha/ }));
    await userEvent.type(screen.getByLabelText('Why (shown to the employee)'), 'You were off');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() =>
      expect(attendanceApi.decideRequest).toHaveBeenCalledWith('r1', 'reject', {
        note: 'You were off',
      }),
    );
    expect(await screen.findByText(/already marked by hand/)).toBeInTheDocument();
  });

  it('fetches again at once when the server signals a new HR notification', async () => {
    signIn(['MARK_ATTENDANCE']);
    renderPage();
    await screen.findByText('Asha');
    expect(attendanceApi.requests).toHaveBeenCalledTimes(1);
    dispatchServerSignal('HR_NOTIFICATIONS_CHANGED');
    await waitFor(() => expect(attendanceApi.requests).toHaveBeenCalledTimes(2));
  });
});
