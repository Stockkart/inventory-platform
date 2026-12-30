import { describe, expect, it } from 'vitest';
import { HR_PERMISSIONS } from '@inventory-platform/access';
import {
  EMPTY_EMPLOYEE_FORM,
  IFSC_PATTERN,
  UPI_PATTERN,
  newEmployeeForm,
  validateEmployeeForm,
  type EmployeeFormValue,
} from './employee-validation';
import {
  employeeToForm,
  designationFromRole,
  fillFromLogin,
  formToRequest,
  linkRequest,
  unlinkedLogins,
} from './employee-form';
import { lockedPermissions, togglePermission, type HrRequiresMap } from './permission-closure';
import {
  cycleRange,
  formatInr,
  formatInstantDate,
  formatDateTimeIst,
  formatMonth,
  formatSalaryPeriod,
} from './format';
import type { EmployeeResponse } from './employee.types';

const REQUIRES: HrRequiresMap = {
  MARK_ATTENDANCE: ['VIEW_ATTENDANCE'],
  APPROVE_LEAVE: ['VIEW_ATTENDANCE'],
  ADD_EDIT_EMPLOYEES: ['VIEW_EMPLOYEES'],
  RUN_PAYROLL: ['VIEW_SALARIES', 'VIEW_EMPLOYEES'],
  RECORD_PAYMENTS: ['VIEW_SALARIES', 'VIEW_EMPLOYEES'],
  MANAGE_ADVANCES: ['VIEW_SALARIES', 'VIEW_EMPLOYEES'],
};

const form = (patch: Partial<EmployeeFormValue>): EmployeeFormValue => ({
  ...EMPTY_EMPLOYEE_FORM,
  name: 'Ravi',
  joinDate: '2026-01-05',
  ...patch,
});
const ALL = { creating: true, withPay: true, withPayment: true };

describe('employee validation mirrors the backend patterns', () => {
  it.each([
    ['HDFC0001234', true],
    ['SBIN0ABC123', true],
    ['hdfc0001234', false],
    ['HDFC1001234', false],
    ['HDFC000123', false],
    ['HDF00001234', false],
  ])('IFSC %s → %s', (ifsc, ok) => {
    expect(IFSC_PATTERN.test(ifsc)).toBe(ok);
  });

  it.each([
    ['ravi.k@okaxis', true],
    ['ra-vi_9@ybl', true],
    ['r@ok', false],
    ['ravi@1bank', false],
    ['ravi', false],
    ['ravi@o', false],
  ])('UPI %s → %s', (upi, ok) => {
    expect(UPI_PATTERN.test(upi)).toBe(ok);
  });

  it('needs a name; code only on update', () => {
    expect(validateEmployeeForm(form({ name: ' ' }), ALL).name).toBe('Employee name is required');
    expect(validateEmployeeForm(form({}), ALL).code).toBeUndefined();
    expect(validateEmployeeForm(form({}), { ...ALL, creating: false }).code).toBe(
      'Employee code is required',
    );
  });

  it('upper-cases IFSC before checking and asks for bank details for BANK', () => {
    expect(
      validateEmployeeForm(
        form({ paymentMethod: 'BANK', bankAccountNumber: '12345678', ifsc: 'hdfc0001234' }),
        ALL,
      ),
    ).toEqual({});
    const missing = validateEmployeeForm(form({ paymentMethod: 'BANK' }), ALL);
    expect(missing.bankAccountNumber).toBe('Bank payment needs the account number and IFSC');
    expect(missing.ifsc).toBe('Bank payment needs the account number and IFSC');
    expect(validateEmployeeForm(form({ paymentMethod: 'UPI', upiId: 'bad' }), ALL).upiId).toBe(
      'UPI ID must look like name@bank',
    );
  });

  it('ignores payment fields when the caller cannot see salaries', () => {
    expect(
      validateEmployeeForm(form({ paymentMethod: 'BANK', ifsc: 'nope' }), {
        creating: true,
        withPay: false,
        withPayment: false,
      }),
    ).toEqual({});
  });

  it('checks pay only once an amount is typed', () => {
    expect(validateEmployeeForm(form({ payType: 'MONTHLY' }), ALL)).toEqual({});
    expect(
      validateEmployeeForm(form({ payType: 'MONTHLY', salaryAmount: '10.005' }), ALL).salaryAmount,
    ).toBe('Salary must be more than 0, in rupees and paise');
  });

  it('requires a join date; the Add form starts at today', () => {
    expect(validateEmployeeForm(form({ joinDate: '' }), ALL).joinDate).toBe(
      'Join date is required',
    );
    expect(validateEmployeeForm(form({ joinDate: '' }), { ...ALL, creating: false }).joinDate).toBe(
      'Join date is required',
    );
    expect(newEmployeeForm(new Date(2026, 8, 7)).joinDate).toBe('2026-09-07');
  });

  it('wants both own working hours; an end earlier than the start is the next morning', () => {
    expect(validateEmployeeForm(form({ workStart: '10:00' }), ALL).workStart).toMatch(/both/);
    // employee-shifts D9: night hours up to 16 hours
    expect(
      validateEmployeeForm(form({ workStart: '22:00', workEnd: '06:00' }), ALL).workStart,
    ).toBeUndefined();
    expect(
      validateEmployeeForm(form({ workStart: '10:00', workEnd: '09:00' }), ALL).workStart,
    ).toMatch(/16 hours/);
    expect(
      validateEmployeeForm(form({ workStart: '09:00', workEnd: '09:00' }), ALL).workStart,
    ).toMatch(/differ/);
  });

  it('checks the own break field by field (R14.1)', () => {
    expect(validateEmployeeForm(form({ breakStart: '14:00' }), ALL).breakStart).toBeUndefined();
    expect(validateEmployeeForm(form({ breakMinutes: '3' }), ALL).breakStart).toBe(
      'Break length must be between 5 and 180 minutes',
    );
  });
});

const employee = (patch: Partial<EmployeeResponse> = {}): EmployeeResponse => ({
  id: 'e1',
  code: 'EMP-001',
  name: 'Ravi',
  status: 'ACTIVE',
  userId: 'u1',
  paymentMethod: 'UPI',
  upiId: 'ravi@okaxis',
  payHidden: false,
  revision: 3,
  ...patch,
});

describe('employee request mapping', () => {
  it('a PUT by a salary viewer sends payment details, the link and the revision back', () => {
    const body = formToRequest(employeeToForm(employee()), {
      creating: false,
      withSalaries: true,
      userId: 'u1',
      revision: 3,
    });
    expect(body).toMatchObject({
      paymentMethod: 'UPI',
      upiId: 'ravi@okaxis',
      userId: 'u1',
      revision: 3,
    });
    expect(body.salaryAmount).toBeNull();
  });

  it('without VIEW_SALARIES every pay and payment field is null (server keeps them)', () => {
    const body = linkRequest(employee({ payHidden: true, upiId: 'ra***@okaxis' }), null, false);
    expect(body).toMatchObject({
      paymentMethod: null,
      upiId: null,
      bankAccountNumber: null,
      userId: null,
    });
  });

  it('always sends the own break, so a save never clears it by accident (full replace)', () => {
    const stored = employee({ breakStart: '14:00', breakMinutes: null, breakBufferMinutes: 5 });
    const body = linkRequest(stored, 'u1', false);
    expect(body).toMatchObject({ breakStart: '14:00', breakMinutes: null, breakBufferMinutes: 5 });
    const cleared = { ...employeeToForm(stored), breakStart: '', breakBufferMinutes: '' };
    expect(formToRequest(cleared, { creating: false, withSalaries: false })).toMatchObject({
      breakStart: null,
      breakMinutes: null,
      breakBufferMinutes: null,
    });
  });

  it('never copies masked values into the form', () => {
    expect(employeeToForm(employee({ payHidden: true, upiId: 'ra***@okaxis' })).upiId).toBe('');
  });

  it('without VIEW_SALARIES a PUT sends the stored email back, whatever the form holds', () => {
    const form = { ...employeeToForm(employee({ email: 'old@example.com' })), email: 'new@x.in' };
    const body = formToRequest(form, {
      creating: false,
      withSalaries: false,
      mayChangeLinkAndEmail: false,
      userId: 'u9',
      storedEmail: 'old@example.com',
    });
    expect(body).toMatchObject({ email: 'old@example.com', userId: 'u9' });
  });

  it('a create keeps the typed email without VIEW_SALARIES and never links a login', () => {
    const form = { ...employeeToForm(employee()), email: 'sita@example.com' };
    const body = formToRequest(form, { creating: true, withSalaries: false, userId: 'u9' });
    expect(body).toMatchObject({ email: 'sita@example.com', userId: null });
  });

  it('a create by a salary viewer sends the login picked under "Add from your team"', () => {
    const form = { ...employeeToForm(employee()) };
    expect(formToRequest(form, { creating: true, withSalaries: true, userId: 'u9' }).userId).toBe(
      'u9',
    );
    expect(formToRequest(form, { creating: true, withSalaries: true }).userId).toBeNull();
  });
});

describe('Away alerts on the employee (away-alerts L2.2)', () => {
  it('reads the switch from the server and always sends it back', () => {
    expect(employeeToForm(employee()).awayAlertsExempt).toBe(false);
    const exempt = employeeToForm(employee({ awayAlertsExempt: true }));
    expect(exempt.awayAlertsExempt).toBe(true);
    expect(formToRequest(exempt, { creating: false, withSalaries: false }).awayAlertsExempt).toBe(
      true,
    );
    expect(
      formToRequest({ ...exempt, awayAlertsExempt: false }, { creating: true, withSalaries: false })
        .awayAlertsExempt,
    ).toBe(false);
  });
});

describe('Add from your team (run F9)', () => {
  const sita = { userId: 'u9', name: 'Sita', phone: '9123456780', email: 's@x.in' };
  const mohan = { userId: 'u7', name: 'Mohan', phone: null, email: 'm@x.in' };

  it('offers unlinked logins only, and your own login only to the owner', () => {
    const logins = [
      { userId: 'u1', name: 'Me' },
      sita,
      { userId: 'u8', name: 'Taken', linkedEmployeeId: 'e1' },
    ];
    expect(unlinkedLogins(logins, 'u1', false).map((l) => l.userId)).toEqual(['u9']);
    expect(unlinkedLogins(logins, 'u1', true).map((l) => l.userId)).toEqual(['u1', 'u9']);
  });

  it('fills empty fields, replaces its own earlier fill and keeps what the user typed', () => {
    const empty = employeeToForm(employee({ name: '', phone: null, email: null }));
    const one = fillFromLogin(empty, null, sita);
    expect([one.name, one.phone, one.email]).toEqual(['Sita', '9123456780', 's@x.in']);

    const typed = { ...one, name: 'Sita Devi' };
    const two = fillFromLogin(typed, sita, mohan);
    // Name was typed over, so it stays; phone/email still showed Sita's, so they follow Mohan.
    expect([two.name, two.phone, two.email]).toEqual(['Sita Devi', '', 'm@x.in']);

    const none = fillFromLogin(two, mohan, null);
    expect([none.name, none.phone, none.email]).toEqual(['Sita Devi', '', '']);
  });
});

describe('designation from the shop role (hr-improvements R2)', () => {
  const cashier = { userId: 'u9', name: 'Sita', role: 'CASHIER' };
  const manager = { userId: 'u7', name: 'Mohan', role: 'MANAGER' };
  const worker = { userId: 'u5', name: 'Ravi', role: 'WORKER' };

  it('maps staff roles and gives a worker or an unknown role nothing', () => {
    expect(['OWNER', 'ADMIN', 'MANAGER', 'CASHIER'].map(designationFromRole)).toEqual([
      'Owner',
      'Admin',
      'Manager',
      'Cashier',
    ]);
    expect([
      designationFromRole('WORKER'),
      designationFromRole(null),
      designationFromRole('X'),
    ]).toEqual(['', '', '']);
  });

  it('fills the designation on "Add from your team" like the other login fields', () => {
    const empty = employeeToForm(employee({ name: '', designation: null }));
    const one = fillFromLogin(empty, null, cashier);
    expect(one.designation).toBe('Cashier');
    expect(fillFromLogin(one, cashier, manager).designation).toBe('Manager');
    expect(fillFromLogin(one, cashier, worker).designation).toBe('');
    const typed = { ...one, designation: 'Senior cashier' };
    expect(fillFromLogin(typed, cashier, manager).designation).toBe('Senior cashier');
  });

  it('linking fills an empty designation only', () => {
    const none = employee({ designation: null });
    expect(linkRequest(none, 'u7', true, manager).designation).toBe('Manager');
    expect(linkRequest(employee({ designation: 'Cook' }), 'u7', true, manager).designation).toBe(
      'Cook',
    );
    expect(linkRequest(none, 'u5', true, worker).designation).toBeNull();
    expect(linkRequest(none, null, true, manager).designation).toBeNull();
  });
});

describe('permission closure', () => {
  it('ticking RUN_PAYROLL also ticks what it needs, in enum order', () => {
    expect(togglePermission([], 'RUN_PAYROLL', true, REQUIRES, HR_PERMISSIONS)).toEqual([
      'VIEW_EMPLOYEES',
      'VIEW_SALARIES',
      'RUN_PAYROLL',
    ]);
  });

  it('locks needed permissions while something needs them; unticking keeps them', () => {
    const row = togglePermission([], 'MARK_ATTENDANCE', true, REQUIRES, HR_PERMISSIONS);
    expect([...lockedPermissions(row, REQUIRES)]).toEqual(['VIEW_ATTENDANCE']);
    const after = togglePermission(row, 'MARK_ATTENDANCE', false, REQUIRES, HR_PERMISSIONS);
    expect(after).toEqual(['VIEW_ATTENDANCE']);
    expect(lockedPermissions(after, REQUIRES).size).toBe(0);
  });
});

describe('formatting', () => {
  it('uses Indian grouping for rupees', () => {
    expect(formatInr(123456.5)).toBe('₹1,23,456.50');
    expect(formatInr(null)).toBe('—');
    expect(formatMonth('2026-04')).toBe('April 2026');
  });

  it('spells an instant as its Indian calendar day', () => {
    // 20:30 UTC on 11 May is already 12 May in Asia/Kolkata (+05:30).
    expect(formatInstantDate('2026-05-11T20:30:00Z')).toBe('12 May 2026');
    expect(formatInstantDate('2026-05-11T18:29:59Z')).toBe('11 May 2026');
    expect(formatInstantDate(null)).toBe('—');
    expect(formatInstantDate('not a date')).toBe('not a date');
  });

  it('spells an instant with its Indian clock time (the Join requests tab)', () => {
    // 08:30 UTC = 14:00 IST; the browser's own zone must not leak in.
    expect(formatDateTimeIst('2026-05-12T08:30:00Z').replace(/\u202f/g, ' ')).toBe(
      '12 May 2026, 2:00 pm',
    );
    expect(formatDateTimeIst(null)).toBe('—');
    expect(formatDateTimeIst('not a date')).toBe('not a date');
  });
});

describe('salary month range (cycleRange mirrors the backend)', () => {
  it('start day 1 (or none) is the calendar month', () => {
    expect(cycleRange('2026-10', 1)).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(cycleRange('2026-09', null)).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(cycleRange('2028-02', 1)).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(cycleRange('2027-02', 1)).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  });

  it('start day 26 runs from the 26th of the previous month to the 25th', () => {
    expect(cycleRange('2026-10', 26)).toEqual({ from: '2026-09-26', to: '2026-10-25' });
    expect(cycleRange('2027-01', 26)).toEqual({ from: '2026-12-26', to: '2027-01-25' });
    expect(cycleRange('2027-03', 26)).toEqual({ from: '2027-02-26', to: '2027-03-25' });
  });

  it('start day 28 works across Jan, Mar and a leap February', () => {
    expect(cycleRange('2027-01', 28)).toEqual({ from: '2026-12-28', to: '2027-01-27' });
    expect(cycleRange('2028-03', 28)).toEqual({ from: '2028-02-28', to: '2028-03-27' });
    expect(cycleRange('2028-02', 28)).toEqual({ from: '2028-01-28', to: '2028-02-27' });
  });

  it('formats a period with its dates, or the calendar month without them', () => {
    expect(
      formatSalaryPeriod({ period: '2026-10', fromDate: '2026-09-26', toDate: '2026-10-25' }),
    ).toBe('October 2026 · 26 Sep – 25 Oct');
    expect(formatSalaryPeriod({ period: '2028-02' })).toBe('February 2028 · 1 Feb – 29 Feb');
  });
});
