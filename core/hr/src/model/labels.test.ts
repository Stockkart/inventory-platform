import { describe, expect, it } from 'vitest';
import { WORKER_NOTIFICATION_TYPES } from '@inventory-platform/attendance-protocol';
import type { AttendanceSource, PunchFlag, PunchSource } from './attendance.types';
import type { WorkerJoinStatus } from './join-request.types';
import type { HrNotificationType } from './me.types';
import {
  ATTENDANCE_SOURCE_LABELS,
  AUDIT_ACTION_LABELS,
  JOIN_REQUEST_STATUS_LABELS,
  LEAVE_STATUS_LABELS,
  MANUAL_MARK_REASONS,
  MANUAL_MARK_REASON_LABELS,
  NOTIFICATION_TYPE_LABELS,
  PUNCH_FLAG_LABELS,
  PUNCH_SOURCE_LABELS,
  UNKNOWN_LABEL,
  attendanceSourceLabel,
  captureChips,
  joinRequestStatusLabel,
  manualMarkReasonLabel,
  notificationTypeLabel,
  punchFlagLabel,
  punchSourceLabel,
  shiftColumnLabel,
  shiftTimes,
} from './labels';

const PUNCH_FLAGS: PunchFlag[] = [
  'OUTSIDE_SHOP',
  'LOW_ACCURACY',
  'NO_LOCATION',
  'LOCKED_PERIOD',
  'FAKE_LOCATION',
  'RECORDED_OFFLINE',
];
const PUNCH_SOURCES: PunchSource[] = ['SELF', 'BIOMETRIC_APP', 'DEVICE_FILE', 'BRIDGE'];
const ATTENDANCE_SOURCES: AttendanceSource[] = [
  'MANUAL',
  'BULK_PRESENT',
  'SELF_CHECK_IN',
  'BIOMETRIC_APP',
];

describe('Attendance app labels (R8.1, R8.3, R7.3)', () => {
  it('names the Attendance app source and its two new flags', () => {
    expect(PUNCH_SOURCE_LABELS.BIOMETRIC_APP).toBe('Attendance app');
    expect(ATTENDANCE_SOURCE_LABELS.BIOMETRIC_APP).toBe('Attendance app');
    expect(PUNCH_FLAG_LABELS.FAKE_LOCATION).toBe('Fake location');
    expect(PUNCH_FLAG_LABELS.RECORDED_OFFLINE).toBe('Recorded offline');
  });

  it('uses the three register words: Hand, My HR, Attendance app', () => {
    expect(ATTENDANCE_SOURCE_LABELS.MANUAL).toBe('Hand');
    expect(ATTENDANCE_SOURCE_LABELS.BULK_PRESENT).toBe('Hand');
    expect(ATTENDANCE_SOURCE_LABELS.SELF_CHECK_IN).toBe('My HR');
    expect(PUNCH_SOURCE_LABELS.SELF).toBe('My HR');
  });

  it('labels every known constant with a non-empty word', () => {
    for (const f of PUNCH_FLAGS) expect(punchFlagLabel(f)).toBe(PUNCH_FLAG_LABELS[f]);
    for (const s of PUNCH_SOURCES) expect(punchSourceLabel(s)).toBe(PUNCH_SOURCE_LABELS[s]);
    for (const s of ATTENDANCE_SOURCES) {
      expect(attendanceSourceLabel(s)).toBe(ATTENDANCE_SOURCE_LABELS[s]);
    }
    for (const r of MANUAL_MARK_REASONS) {
      expect(manualMarkReasonLabel(r)).toBe(MANUAL_MARK_REASON_LABELS[r]);
    }
    for (const label of [
      ...Object.values(PUNCH_FLAG_LABELS),
      ...Object.values(PUNCH_SOURCE_LABELS),
      ...Object.values(ATTENDANCE_SOURCE_LABELS),
      ...Object.values(MANUAL_MARK_REASON_LABELS),
    ]) {
      expect(label.trim().length).toBeGreaterThan(0);
      expect(label).not.toBe(UNKNOWN_LABEL);
    }
  });

  it('renders a value this build does not know as "unknown" and never throws', () => {
    for (const odd of ['NEW_FLAG', '', 'self', 'toString', 'constructor', '__proto__']) {
      expect(punchFlagLabel(odd)).toBe('unknown');
      expect(punchSourceLabel(odd)).toBe('unknown');
      expect(attendanceSourceLabel(odd)).toBe('unknown');
      expect(manualMarkReasonLabel(odd)).toBe('unknown');
    }
    expect(punchSourceLabel(null)).toBe('unknown');
    expect(punchSourceLabel(undefined)).toBe('unknown');
    expect(punchFlagLabel(null)).toBe('unknown');
    expect(attendanceSourceLabel(undefined)).toBe('unknown');
    expect(manualMarkReasonLabel(null)).toBe('unknown');
  });

  it('offers the five quick picks in the prompt order', () => {
    expect(MANUAL_MARK_REASONS.map((r) => MANUAL_MARK_REASON_LABELS[r])).toEqual([
      'Forgot phone',
      'Phone not working',
      'No network',
      'Biometric not working',
      'Other',
    ]);
  });

  it('describes the pairing history actions', () => {
    expect(AUDIT_ACTION_LABELS.DEVICE_PAIRED).toBe('Phone paired');
    expect(AUDIT_ACTION_LABELS.DEVICE_REPLACED).toBe('Phone replaced');
    expect(AUDIT_ACTION_LABELS.DEVICE_UNPAIRED).toBe('Phone unpaired');
    expect(AUDIT_ACTION_LABELS.PAIRING_CODE_CREATED).toBe('Pairing code created');
    expect(AUDIT_ACTION_LABELS.DEVICE_CONSENT_UPDATED).toBe('Consent updated');
  });

  it('describes the four worker-app history actions', () => {
    expect(AUDIT_ACTION_LABELS.JOIN_REQUEST_APPROVED).toBe('Join request approved');
    expect(AUDIT_ACTION_LABELS.JOIN_REQUEST_REJECTED).toBe('Join request rejected');
    expect(AUDIT_ACTION_LABELS.PAIRING_CODE_REFUSED).toBe('Pairing code refused');
    expect(AUDIT_ACTION_LABELS.PROFILE_REQUESTED).toBe('Profile details requested');
  });
});

describe('worker join request and notification labels (worker-app R4.2, R4.13, R10.5)', () => {
  const STATUSES: WorkerJoinStatus[] = [
    'PENDING',
    'APPROVING',
    'APPROVED',
    'REJECTED',
    'WITHDRAWN',
  ];
  const LEAVE_TYPES: HrNotificationType[] = ['LEAVE_REQUESTED', 'LEAVE_APPROVED', 'LEAVE_REJECTED'];

  it('labels every status and notification type with a non-empty word', () => {
    for (const s of STATUSES) expect(joinRequestStatusLabel(s)).toBe(JOIN_REQUEST_STATUS_LABELS[s]);
    for (const t of [...LEAVE_TYPES, ...WORKER_NOTIFICATION_TYPES]) {
      expect(notificationTypeLabel(t)).toBe(NOTIFICATION_TYPE_LABELS[t]);
    }
    for (const label of [
      ...Object.values(JOIN_REQUEST_STATUS_LABELS),
      ...Object.values(NOTIFICATION_TYPE_LABELS),
    ]) {
      expect(label.trim().length).toBeGreaterThan(0);
      expect(label).not.toBe(UNKNOWN_LABEL);
    }
  });

  it('has a heading for each of the four new notification types and the three leave ones', () => {
    expect(Object.keys(NOTIFICATION_TYPE_LABELS).sort()).toEqual(
      [
        ...LEAVE_TYPES,
        ...WORKER_NOTIFICATION_TYPES,
        'ATTENDANCE_REQUESTED',
        'ATTENDANCE_REQUEST_APPROVED',
        'ATTENDANCE_REQUEST_REJECTED',
        'NOTICE',
        'ATTENDANCE_CLOSING_SOON',
        'LEAVE_DEADLINE_SOON',
        'PAYROLL_REVIEW_OPEN',
        'PAYROLL_REVIEW_OVERDUE',
        'PAYSLIP_READY',
        'SALARY_PAID',
        'PAY_QUERY',
        'DEVICE_REPLACED',
        'LEAVE_CANCEL_REQUESTED',
        'LEAVE_CANCEL_APPROVED',
        'LEAVE_CANCEL_KEPT',
        'PROFILE_CHANGE_REQUESTED',
        'PROFILE_CHANGE_APPROVED',
        'PROFILE_CHANGE_REJECTED',
        'PRESENCE_AWAY',
        'PRESENCE_AWAY_SELF',
      ].sort(),
    );
    expect(Object.keys(NOTIFICATION_TYPE_LABELS)).toHaveLength(27);
    expect(NOTIFICATION_TYPE_LABELS.PRESENCE_AWAY).toBe('Left the shop area');
    expect(NOTIFICATION_TYPE_LABELS.PRESENCE_AWAY_SELF).toBe('You left the shop area');
    expect(NOTIFICATION_TYPE_LABELS.JOIN_REQUEST_RECEIVED).toBe('Join request');
    expect(NOTIFICATION_TYPE_LABELS.PROFILE_REQUESTED).toBe('Profile details requested');
    expect(NOTIFICATION_TYPE_LABELS.LEAVE_CANCEL_REQUESTED).toBe('Leave cancellation requested');
    expect(NOTIFICATION_TYPE_LABELS.PROFILE_CHANGE_REQUESTED).toBe('Profile change requested');
  });

  it('calls a leave the employee asked to cancel "Cancellation requested"', () => {
    expect(LEAVE_STATUS_LABELS.CANCEL_REQUESTED).toBe('Cancellation requested');
  });

  it('renders the removed LINK_REQUEST_* types as plain "unknown" text, never throws (D11, R10.2)', () => {
    expect(NOTIFICATION_TYPE_LABELS).not.toHaveProperty('LINK_REQUEST_APPROVED');
    expect(NOTIFICATION_TYPE_LABELS).not.toHaveProperty('LINK_REQUEST_REJECTED');
    expect(notificationTypeLabel('LINK_REQUEST_APPROVED')).toBe(UNKNOWN_LABEL);
    expect(notificationTypeLabel('LINK_REQUEST_REJECTED')).toBe(UNKNOWN_LABEL);
  });

  it('renders a type this build does not know as "unknown" and never throws', () => {
    for (const odd of ['SOMETHING_NEW', '', 'join', 'toString', 'constructor', '__proto__']) {
      expect(joinRequestStatusLabel(odd)).toBe('unknown');
      expect(notificationTypeLabel(odd)).toBe('unknown');
    }
    expect(joinRequestStatusLabel(null)).toBe('unknown');
    expect(joinRequestStatusLabel(undefined)).toBe('unknown');
    expect(notificationTypeLabel(null)).toBe('unknown');
    expect(notificationTypeLabel(undefined)).toBe('unknown');
  });
});

describe('captureChips with the Attendance app flags (R8.3–R8.4)', () => {
  it('adds "Fake location" and "Recorded offline", each at most once', () => {
    expect(
      captureChips({
        flags: ['RECORDED_OFFLINE', 'FAKE_LOCATION', 'RECORDED_OFFLINE', 'FAKE_LOCATION'],
      }),
    ).toEqual(['Recorded offline', 'Fake location']);
  });

  it('can show both new chips with the existing ones', () => {
    expect(
      captureChips({
        missingCheckOut: true,
        flags: ['OUTSIDE_SHOP', 'LOW_ACCURACY', 'NO_LOCATION', 'FAKE_LOCATION', 'RECORDED_OFFLINE'],
      }),
    ).toEqual([
      'Missing check-out',
      'Outside shop',
      'Location unclear',
      'Fake location',
      'Recorded offline',
    ]);
  });

  it('skips the reserved LOCKED_PERIOD flag and any flag it does not know, without throwing', () => {
    const flags = ['LOCKED_PERIOD', 'SOMETHING_NEW', 'FAKE_LOCATION'] as unknown as PunchFlag[];
    expect(captureChips({ flags })).toEqual(['Fake location']);
    expect(captureChips({ flags: ['constructor'] as unknown as PunchFlag[] })).toEqual([]);
  });
});

describe('bell links for My pay (team-app-pay A3, A6)', () => {
  it('sends a pay question to payroll and the worker alerts to My HR', async () => {
    const { hrNotificationPath, HR_PAYROLL_PATH, MY_HR_PATH } = await import(
      '../ui/hrHeaderNotifications'
    );
    const row = (type: string) => ({ type } as Parameters<typeof hrNotificationPath>[0]);
    expect(hrNotificationPath(row('PAY_QUERY'))).toBe(HR_PAYROLL_PATH);
    expect(hrNotificationPath(row('PAYSLIP_READY'))).toBe(MY_HR_PATH);
    expect(hrNotificationPath(row('SALARY_PAID'))).toBe(MY_HR_PATH);
  });
});

describe('shift labels (employee-shifts D8)', () => {
  it("names today's shift, else Own hours or Shop hours", () => {
    expect(
      shiftColumnLabel({ hoursSource: 'SHIFT', shiftToday: { id: 'm', name: 'Morning' } }),
    ).toBe('Morning');
    expect(shiftColumnLabel({ hoursSource: 'OWN', shiftToday: { id: 'm', name: 'Morning' } })).toBe(
      'Own hours',
    );
    expect(shiftColumnLabel({ hoursSource: 'SHOP', shiftToday: null })).toBe('Shop hours');
    expect(shiftColumnLabel({})).toBe('Shop hours');
    expect(shiftTimes({ workStart: '07:00', workEnd: '15:00' })).toBe('07:00–15:00');
    expect(shiftTimes({ workStart: '22:00', workEnd: '06:00' })).toBe('22:00–06:00 (+1)');
  });
});
