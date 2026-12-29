// HR notifications in the dashboard header bell (R6.9; worker-app R10.5). Moved from the per-page
// HR inbox: fetches `/me/notifications?since=` at once on the server's live signal, and every 5 min
// and on focus as a fallback; keeps the cursor, marks rows
// read, links each row to its page; "Clear all" reads all and empties the bell on this device.
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import {
  dispatchServerSignal,
  useAuthStore,
  useShopAccessStore,
} from '@inventory-platform/session';
import type { HrNotificationResponse } from '@inventory-platform/hr/types';
import { HR_INBOX_POLL_MS } from '../queries/hooks';
import {
  HR_ATTENDANCE_PATH,
  HR_ATTENDANCE_REQUESTS_PATH,
  HR_JOIN_REQUESTS_PATH,
  HR_LEAVE_CANCEL_REQUESTS_PATH,
  HR_LEAVE_PATH,
  HR_PROFILE_CHANGES_PATH,
  MY_HR_PATH,
  hrNotificationPath,
  useHrHeaderNotifications,
} from './hrHeaderNotifications';

const meApi = vi.hoisted(() => ({
  notifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));
vi.mock('../api/me.api', () => ({ meApi }));

const SHOP = 'shop-1';

function signIn(permissions: HrPermission[], employeeId: string | null) {
  useAuthStore.setState({ user: { shopId: SHOP, userId: 'u1' } } as never);
  useShopAccessStore.setState({
    byShopId: {
      [SHOP]: {
        owner: false,
        modules: { hr: true },
        hr: { permissions, employeeId },
      } as unknown as ShopAccess,
    },
  });
}

function renderSource(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useHrHeaderNotifications(), { wrapper });
}

const T1 = '2026-10-06T09:00:00Z';
const T2 = '2026-10-06T09:01:30Z';
const REQUESTED: HrNotificationResponse = {
  id: 'n1',
  type: 'LEAVE_REQUESTED',
  leaveRequestId: 'r1',
  text: 'Asha asked for leave on 8 Oct',
  createdAt: T1,
  read: false,
};
const LATER: HrNotificationResponse = {
  ...REQUESTED,
  id: 'n2',
  leaveRequestId: 'r2',
  text: 'Ravi asked for leave on 9 Oct',
  createdAt: T2,
};
const JOIN: HrNotificationResponse = {
  id: 'n3',
  type: 'JOIN_REQUEST_RECEIVED',
  joinRequestId: 'j1',
  text: 'Priya asked to join',
  createdAt: T1,
  read: false,
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  meApi.markAllNotificationsRead.mockResolvedValue(2);
  meApi.markNotificationRead.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  focusManager.setFocused(undefined);
  window.localStorage.clear();
  useShopAccessStore.setState({ byShopId: {} });
  useAuthStore.setState({ user: null } as never);
});

describe('useHrHeaderNotifications', () => {
  it('polls every 5 min and on focus from the last cursor, newest first', async () => {
    signIn(['VIEW_ATTENDANCE', 'APPROVE_LEAVE'], null);
    meApi.notifications
      .mockResolvedValueOnce({ items: [REQUESTED], cursor: T1 })
      .mockResolvedValueOnce({ items: [LATER], cursor: T2 })
      .mockResolvedValue({ items: [], cursor: T2 });
    const { result } = renderSource();

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(meApi.notifications).toHaveBeenNthCalledWith(1, null);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(HR_INBOX_POLL_MS);
    });
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    // The second poll asks only for rows newer than the first poll's cursor.
    expect(meApi.notifications).toHaveBeenNthCalledWith(2, T1);
    expect(result.current.items.map((n) => n.message)).toEqual([
      'Ravi asked for leave on 9 Oct',
      'Asha asked for leave on 8 Oct',
    ]);

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await waitFor(() => expect(meApi.notifications).toHaveBeenNthCalledWith(3, T2));
  });

  it('fetches at once when the server signals a new HR notification', async () => {
    signIn(['VIEW_ATTENDANCE', 'APPROVE_LEAVE'], null);
    meApi.notifications
      .mockResolvedValueOnce({ items: [REQUESTED], cursor: T1 })
      .mockResolvedValueOnce({ items: [LATER], cursor: T2 });
    const { result } = renderSource();
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    // Well before the fallback poll; an unrelated window event changes nothing.
    act(() => window.dispatchEvent(new CustomEvent('sk:server-signal', { detail: 'OTHER' })));
    act(() => dispatchServerSignal('HR_NOTIFICATIONS_CHANGED'));
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(meApi.notifications).toHaveBeenCalledTimes(2);
    expect(meApi.notifications).toHaveBeenNthCalledWith(2, T1);
  });

  it('gives a leave request its title and the leave page, and marks it read', async () => {
    signIn(['VIEW_ATTENDANCE', 'APPROVE_LEAVE'], null);
    meApi.notifications.mockResolvedValue({ items: [REQUESTED], cursor: T1 });
    const { result } = renderSource();

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.items[0]).toMatchObject({
      id: 'n1',
      title: 'Leave requested',
      message: 'Asha asked for leave on 8 Oct',
      read: false,
      path: HR_LEAVE_PATH,
    });

    act(() => result.current.markRead('n1'));
    await waitFor(() => expect(result.current.items[0].read).toBe(true));
    expect(meApi.markNotificationRead).toHaveBeenCalledWith('n1');
  });

  it('does not poll for members who neither approve, mark attendance nor are linked', async () => {
    signIn(['VIEW_ATTENDANCE', 'VIEW_EMPLOYEES'], null);
    const { result } = renderSource();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(HR_INBOX_POLL_MS);
    });
    expect(result.current.items).toEqual([]);
    expect(meApi.notifications).not.toHaveBeenCalled();
  });

  it('sends someone who adds employees from a join request to the Join requests tab (R10.5)', async () => {
    signIn(['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES'], null);
    meApi.notifications.mockResolvedValue({ items: [JOIN], cursor: T1 });
    const { result } = renderSource();

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.items[0]).toMatchObject({
      title: 'Join request',
      path: HR_JOIN_REQUESTS_PATH,
    });
    expect(HR_JOIN_REQUESTS_PATH).toBe('/dashboard/hr/employees?tab=join-requests');
  });

  it('polls for attendance markers, who approve attendance requests', async () => {
    signIn(['VIEW_ATTENDANCE', 'MARK_ATTENDANCE'], null);
    const asked = {
      ...JOIN,
      id: 'n5',
      type: 'ATTENDANCE_REQUESTED',
      joinRequestId: null,
      attendanceRequestId: 'a1',
      text: 'Asha asked to mark 8 Oct',
    } as HrNotificationResponse;
    meApi.notifications.mockResolvedValue({ items: [asked], cursor: T1 });
    const { result } = renderSource();

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.items[0]).toMatchObject({
      title: 'Attendance request',
      path: HR_ATTENDANCE_REQUESTS_PATH,
    });
  });

  it.each([
    ['LEAVE_CANCEL_REQUESTED', 'Leave cancellation requested', HR_LEAVE_CANCEL_REQUESTS_PATH],
    ['LEAVE_CANCEL_APPROVED', 'Leave cancelled', MY_HR_PATH],
    ['LEAVE_CANCEL_KEPT', 'Leave stays approved', MY_HR_PATH],
    ['PROFILE_CHANGE_REQUESTED', 'Profile change requested', HR_PROFILE_CHANGES_PATH],
    ['PROFILE_CHANGE_APPROVED', 'Profile change approved', MY_HR_PATH],
    ['PROFILE_CHANGE_REJECTED', 'Profile change not approved', MY_HR_PATH],
    ['DEVICE_REPLACED', 'Attendance moved to a new phone', MY_HR_PATH],
    // away-alerts L5.1: the approver row opens today's attendance, the worker's own My HR
    ['PRESENCE_AWAY', 'Left the shop area', HR_ATTENDANCE_PATH],
    ['PRESENCE_AWAY_SELF', 'You left the shop area', MY_HR_PATH],
  ])('gives %s the heading "%s" and its page', async (type, title, path) => {
    signIn(['VIEW_ATTENDANCE', 'APPROVE_LEAVE', 'ADD_EDIT_EMPLOYEES'], 'e1');
    const row = {
      ...JOIN,
      id: 'n6',
      type,
      text: 'Server text',
    } as unknown as HrNotificationResponse;
    meApi.notifications.mockResolvedValue({ items: [row], cursor: T1 });
    const { result } = renderSource();

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.items[0]).toMatchObject({ title, message: 'Server text', path });
    expect(hrNotificationPath(row)).toBe(path);
  });

  it('opens the leave page on requests to cancel and the Profile changes tab', () => {
    expect(HR_LEAVE_CANCEL_REQUESTS_PATH).toBe('/dashboard/hr/leave?status=CANCEL_REQUESTED');
    expect(HR_PROFILE_CHANGES_PATH).toBe('/dashboard/hr/employees?tab=profile-changes');
  });

  it('shows a type this build does not know as "HR update", linking to My HR', async () => {
    signIn(['VIEW_ATTENDANCE'], 'e1');
    const unknown = {
      ...JOIN,
      id: 'n4',
      type: 'SOMETHING_NEW',
      text: 'A newer backend wrote this',
    } as unknown as HrNotificationResponse;
    meApi.notifications.mockResolvedValue({ items: [unknown], cursor: T1 });
    const { result } = renderSource();

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.items[0]).toMatchObject({
      title: 'HR update',
      message: 'A newer backend wrote this',
      path: MY_HR_PATH,
    });
  });

  it('"Clear all" reads every row and empties the bell, also after a reload; newer rows show', async () => {
    signIn(['VIEW_ATTENDANCE', 'APPROVE_LEAVE'], null);
    meApi.notifications.mockResolvedValue({ items: [REQUESTED], cursor: T1 });
    const first = renderSource();
    await waitFor(() => expect(first.result.current.items).toHaveLength(1));

    act(() => first.result.current.clearAll());
    expect(first.result.current.items).toEqual([]);
    await waitFor(() => expect(meApi.markAllNotificationsRead).toHaveBeenCalledTimes(1));
    first.unmount();

    // A fresh page load still hides the cleared row, and shows a newer one.
    meApi.notifications.mockReset();
    meApi.notifications.mockResolvedValue({ items: [REQUESTED, LATER], cursor: T2 });
    const second = renderSource();
    await waitFor(() => expect(meApi.notifications).toHaveBeenCalled());
    await waitFor(() => expect(second.result.current.items.map((n) => n.id)).toEqual(['n2']));
  });
});
