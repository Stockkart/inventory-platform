import { useCallback, useMemo, useState } from 'react';
import type { HeaderNotification, HeaderNotificationSource } from '@inventory-platform/contracts';
import {
  NOTIFICATION_TYPE_LABELS,
  type HrNotificationResponse,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import { useHrInbox, useHrShopId } from '../queries/hooks';

export const HR_LEAVE_PATH = '/dashboard/hr/leave';
export const MY_HR_PATH = '/dashboard/hr/me';
/** The Join requests tab of the Employees page (worker-app R10.5). */
export const HR_JOIN_REQUESTS_PATH = '/dashboard/hr/employees?tab=join-requests';
/** Requests to cancel approved leave, on the Leave page (team-app-fixes R8.3). */
export const HR_LEAVE_CANCEL_REQUESTS_PATH = '/dashboard/hr/leave?status=CANCEL_REQUESTED';
/** The Profile changes tab of the Employees page (team-app-fixes R10.3). */
export const HR_PROFILE_CHANGES_PATH = '/dashboard/hr/employees?tab=profile-changes';
/** Workers' requests to mark attendance (team-app-requests-notices R2.3). */
export const HR_ATTENDANCE_REQUESTS_PATH = '/dashboard/hr/attendance/requests';
export const HR_ATTENDANCE_PATH = '/dashboard/hr/attendance';
export const HR_PAYROLL_PATH = '/dashboard/hr/payroll';

/**
 * Where a row leads: approvers to the leave, join or profile change requests, requesters to their
 * own leave (cancel approved or kept, profile change decided, phone replaced: all My HR). A type
 * this build does not know still shows its text and falls back to My HR, never throws.
 */
export function hrNotificationPath(n: HrNotificationResponse): string {
  switch (n.type) {
    case 'LEAVE_REQUESTED':
      return HR_LEAVE_PATH;
    case 'LEAVE_CANCEL_REQUESTED':
      return HR_LEAVE_CANCEL_REQUESTS_PATH;
    case 'JOIN_REQUEST_RECEIVED':
      return HR_JOIN_REQUESTS_PATH;
    case 'PROFILE_CHANGE_REQUESTED':
      return HR_PROFILE_CHANGES_PATH;
    case 'ATTENDANCE_REQUESTED':
      return HR_ATTENDANCE_REQUESTS_PATH;
    // Away alerts (away-alerts L5.1): the daily register shows who is away right now
    case 'PRESENCE_AWAY':
    case 'ATTENDANCE_CLOSING_SOON':
      return HR_ATTENDANCE_PATH;
    case 'PAYROLL_REVIEW_OPEN':
    case 'PAYROLL_REVIEW_OVERDUE':
    case 'PAY_QUERY':
      return HR_PAYROLL_PATH;
    default:
      return MY_HR_PATH;
  }
}

function titleOf(n: HrNotificationResponse): string {
  return (NOTIFICATION_TYPE_LABELS as Record<string, string>)[n.type] ?? 'HR update';
}

/** Rows up to this server time were cleared from the bell on this device, per shop. */
const clearedKey = (shopId: string) => `hr_notifications_cleared_before:${shopId}`;

function readCleared(shopId: string): string {
  if (typeof window === 'undefined' || !shopId) return '';
  try {
    return window.localStorage.getItem(clearedKey(shopId)) ?? '';
  } catch {
    return '';
  }
}

/**
 * HR notifications for the dashboard header bell (R6.9), replacing the bell that sat on each HR
 * page. Leave approvers see new leave requests and requests to cancel leave, employee approvers
 * see new join requests (worker-app R10.5) and profile changes, attendance markers see attendance
 * requests, and employees see decisions on theirs; nobody else polls. The server picks the
 * approver rows by these permissions. Polling is
 * `useHrInbox`'s: every 60 s while the tab is visible, and on focus.
 *
 * "Clear all" marks every row read on the server and hides rows up to the newest one on this
 * device (the server keeps them 90 days), so the bell empties like it does for reminders.
 */
export function useHrHeaderNotifications(): HeaderNotificationSource {
  const shopId = useHrShopId();
  const { can, employeeId, accessLoaded } = useHrAccess();
  const receives =
    accessLoaded &&
    (employeeId != null ||
      can('APPROVE_LEAVE') ||
      can('ADD_EDIT_EMPLOYEES') ||
      can('MARK_ATTENDANCE'));
  const inbox = useHrInbox(receives);
  const [cleared, setCleared] = useState<{ shopId: string; before: string }>(() => ({
    shopId,
    before: readCleared(shopId),
  }));
  const clearedBefore = cleared.shopId === shopId ? cleared.before : readCleared(shopId);

  const items = useMemo<HeaderNotification[]>(
    () =>
      receives
        ? inbox.items
            .filter((n) => !clearedBefore || n.createdAt > clearedBefore)
            .map((n) => ({
              id: n.id,
              title: titleOf(n),
              message: n.text,
              createdAt: n.createdAt,
              read: n.read,
              path: hrNotificationPath(n),
            }))
        : [],
    [receives, inbox.items, clearedBefore],
  );

  // `mutate` is stable across renders, so the returned source only changes with its rows.
  const markReadMutate = inbox.markRead.mutate;
  const markAllReadMutate = inbox.markAllRead.mutate;
  const markRead = useCallback((id: string) => markReadMutate(id), [markReadMutate]);

  const clearAll = useCallback(() => {
    if (items.length === 0) return;
    if (items.some((n) => !n.read)) markAllReadMutate();
    // Server time of the newest row, so the device clock does not matter.
    const before = items.reduce((max, n) => (n.createdAt > max ? n.createdAt : max), '');
    try {
      window.localStorage.setItem(clearedKey(shopId), before);
    } catch {
      // Storage full or blocked: the rows are still marked read.
    }
    setCleared({ shopId, before });
  }, [items, markAllReadMutate, shopId]);

  return useMemo(() => ({ items, markRead, clearAll }), [items, markRead, clearAll]);
}
