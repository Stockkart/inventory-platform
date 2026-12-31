/**
 * HR REST paths (relative to the api-client base, i.e. without `/api/v1`).
 * Settings, holidays, leave types, role grid, setup status, employees and linkable logins are
 * here (task 13.2); attendance and leave since run F3; advances and payroll (runs, adjustments,
 * finalise, reopen) since run F4; payments, payslips, registers, exports and `/me` since run F5;
 * Attendance app pairing, health and consent since the HR-module (biometric app) spec; the
 * worker join-request inbox and "Request profile details" since the worker-app spec.
 */
export const HR_ENDPOINTS = {
  BASE: '/hr',
  SETTINGS: '/hr/settings',
  /** POST an unsaved payslip template → HTML of a sample payslip (payslip-template T4). */
  PAYSLIP_PREVIEW: '/hr/settings/payslip-preview',
  SETUP_STATUS: '/hr/setup-status',
  ROLE_PERMISSIONS: '/hr/role-permissions',
  MEMBER_PERMISSIONS: (userId: string) =>
    `/hr/role-permissions/members/${encodeURIComponent(userId)}`,
  HOLIDAYS: '/hr/holidays',
  HOLIDAY_BY_ID: (id: string) => `/hr/holidays/${encodeURIComponent(id)}`,
  HOLIDAY_TEMPLATE: '/hr/holidays/template',
  ATTENDANCE_REQUESTS: '/hr/attendance-requests',
  ATTENDANCE_REQUEST_DECIDE: (id: string, decision: 'approve' | 'reject') =>
    `/hr/attendance-requests/${encodeURIComponent(id)}/${decision}`,
  NOTICES: '/hr/notices',
  NOTICE_RECIPIENTS: '/hr/notices/recipients',
  NOTICE_BY_ID: (id: string) => `/hr/notices/${encodeURIComponent(id)}`,
  NOTICE_WITHDRAW: (id: string) => `/hr/notices/${encodeURIComponent(id)}/withdraw`,
  HOLIDAY_IMPORT_PREVIEW: '/hr/holidays/import/preview',
  HOLIDAYS_BULK: '/hr/holidays/bulk',
  LEAVE_TYPES: '/hr/leave-types',
  LEAVE_TYPE_BY_ID: (id: string) => `/hr/leave-types/${encodeURIComponent(id)}`,
  EMPLOYEES: '/hr/employees',
  EMPLOYEE_DESIGNATIONS: '/hr/employees/designations',
  /** Give a shift (or the shop's hours) to many employees from a date (employee-shifts S2.2). */
  EMPLOYEE_SHIFT_CHANGES: '/hr/employees/shift-changes',
  EMPLOYEE_BY_ID: (id: string) => `/hr/employees/${encodeURIComponent(id)}`,
  EMPLOYEE_SALARY_REVISIONS: (id: string) =>
    `/hr/employees/${encodeURIComponent(id)}/salary-revisions`,
  EMPLOYEE_EXIT: (id: string) => `/hr/employees/${encodeURIComponent(id)}/exit`,
  // Attendance app pairing of one employee (`EmployeeController`, ADD_EDIT_EMPLOYEES).
  EMPLOYEE_PAIRING: (id: string) => `/hr/employees/${encodeURIComponent(id)}/pairing`,
  EMPLOYEE_PAIRING_CODES: (id: string) => `/hr/employees/${encodeURIComponent(id)}/pairing-codes`,
  EMPLOYEE_PAIRING_UNPAIR: (id: string) => `/hr/employees/${encodeURIComponent(id)}/pairing/unpair`,
  // Worker-app: "Request profile details" on an employee's page (`EmployeeController`,
  // ADD_EDIT_EMPLOYEES, R8.7).
  EMPLOYEE_REQUEST_PROFILE: (id: string) =>
    `/hr/employees/${encodeURIComponent(id)}/request-profile`,
  // Worker-app: the manager's join-request inbox (`JoinRequestInboxController`; Bearer chain,
  // `hr` module on, ADD_EDIT_EMPLOYEES). The worker's own calls (`/hr/worker/**`) are not here:
  // the browser is never the Stockkart Team app.
  JOIN_REQUESTS: '/hr/join-requests',
  JOIN_REQUEST_BY_ID: (id: string) => `/hr/join-requests/${encodeURIComponent(id)}`,
  JOIN_REQUEST_DECISION: (id: string, decision: 'approve' | 'reject') =>
    `/hr/join-requests/${encodeURIComponent(id)}/${decision}`,
  JOIN_REQUESTS_BULK: (decision: 'approve' | 'reject') => `/hr/join-requests/bulk/${decision}`,
  // Workers' name/phone changes waiting for approval (`ProfileChangeController`,
  // ADD_EDIT_EMPLOYEES).
  PROFILE_CHANGES: '/hr/profile-changes',
  PROFILE_CHANGE_DECISION: (id: string, decision: 'approve' | 'reject') =>
    `/hr/profile-changes/${encodeURIComponent(id)}/${decision}`,
  // Attendance app health alerts (`AttendanceAppController`; Bearer chain, VIEW_ATTENDANCE) and
  // the consent text the privacy note is built from (public, no shop data).
  ATTENDANCE_APP_HEALTH: '/hr/attendance-app/health',
  ATTENDANCE_APP_CONSENT_LATEST: '/hr/attendance-app/consent/latest',
  LINKABLE_LOGINS: '/hr/linkable-logins',
  ATTENDANCE_DAILY: '/hr/attendance/daily',
  ATTENDANCE_DAYS: '/hr/attendance/days',
  ATTENDANCE_MARK_UNMARKED_PRESENT: '/hr/attendance/mark-unmarked-present',
  ATTENDANCE_MONTH: '/hr/attendance/month',
  ATTENDANCE_REDERIVE: '/hr/attendance/rederive',
  ATTENDANCE_HISTORY: '/hr/attendance/history',
  // Attendance capture: punches.
  ATTENDANCE_PUNCHES: '/hr/attendance/punches',
  LEAVE_REQUESTS: '/hr/leave-requests',
  LEAVE_PREVIEW: '/hr/leave-requests/preview',
  LEAVE_DECISION: (
    id: string,
    decision: 'approve' | 'reject' | 'cancel' | 'approve-cancel' | 'keep',
  ) =>
    `/hr/leave-requests/${encodeURIComponent(id)}/${
      decision === 'approve-cancel'
        ? 'cancel/approve'
        : decision === 'keep'
        ? 'cancel/keep'
        : decision
    }`,
  LEAVE_BALANCES: '/hr/leave-balances',
  // Run F4: advances and payroll (`AdvanceController`, `PayrollController`).
  ADVANCES: '/hr/advances',
  ADVANCE_CANCEL: (id: string) => `/hr/advances/${encodeURIComponent(id)}/cancel`,
  EMPLOYEE_ADVANCE_STATEMENT: (id: string) =>
    `/hr/employees/${encodeURIComponent(id)}/advance-statement`,
  PAYROLL_RUNS: '/hr/payroll-runs',
  PAYROLL_RUN: (runId: string) => `/hr/payroll-runs/${encodeURIComponent(runId)}`,
  PAYROLL_RUN_ACTION: (runId: string, action: 'recalculate' | 'finalise' | 'reopen' | 'unmarked') =>
    `/hr/payroll-runs/${encodeURIComponent(runId)}/${action}`,
  PAYROLL_LINE_ADJUSTMENTS: (runId: string, lineId: string) =>
    `/hr/payroll-runs/${encodeURIComponent(runId)}/lines/${encodeURIComponent(lineId)}/adjustments`,
  // Run F5: payments, payslips, registers (`PayrollController`, `HrReportController`).
  PAYROLL_PAYMENTS: (runId: string) => `/hr/payroll-runs/${encodeURIComponent(runId)}/payments`,
  PAYROLL_PAYMENT_UNDO: (runId: string, lineId: string) =>
    `/hr/payroll-runs/${encodeURIComponent(runId)}/lines/${encodeURIComponent(
      lineId,
    )}/payment/undo`,
  PAYROLL_PAYSLIP: (runId: string, lineId: string) =>
    `/hr/payroll-runs/${encodeURIComponent(runId)}/lines/${encodeURIComponent(lineId)}/payslip`,
  PAYROLL_PAYSLIPS_EMAIL: (runId: string) =>
    `/hr/payroll-runs/${encodeURIComponent(runId)}/payslips/email`,
  PAYROLL_REGISTER: (runId: string) => `/hr/payroll-runs/${encodeURIComponent(runId)}/register`,
  ATTENDANCE_MONTH_EXPORT: '/hr/attendance/month/export',
  LEAVE_BALANCES_EXPORT: '/hr/leave-balances/export',
  // Run F5: self-service (`HrSelfServiceController`); the server resolves the caller's employee.
  ME: '/hr/me',
  ME_ATTENDANCE: '/hr/me/attendance',
  ME_LEAVE: '/hr/me/leave',
  ME_LEAVE_PREVIEW: '/hr/me/leave/preview',
  ME_LEAVE_REQUESTS: '/hr/me/leave-requests',
  ME_LEAVE_CANCEL: (id: string) => `/hr/me/leave-requests/${encodeURIComponent(id)}/cancel`,
  ME_LEAVE_CANCEL_WITHDRAW: (id: string) =>
    `/hr/me/leave-requests/${encodeURIComponent(id)}/cancel/withdraw`,
  ME_PAYSLIPS: '/hr/me/payslips',
  ME_PUNCHES: '/hr/me/punches',
  // The linked employee's own Attendance app pairing (R2.13); `pairedBy` comes back as "self".
  ME_PAIRING: '/hr/me/pairing',
  ME_PAIRING_CODES: '/hr/me/pairing-codes',
  ME_PAYSLIP_PDF: (lineId: string) => `/hr/me/payslips/${encodeURIComponent(lineId)}/pdf`,
  ME_NOTIFICATIONS: '/hr/me/notifications',
  ME_NOTIFICATION_READ: (id: string) => `/hr/me/notifications/${encodeURIComponent(id)}/read`,
  ME_NOTIFICATIONS_READ_ALL: '/hr/me/notifications/read-all',
} as const;
