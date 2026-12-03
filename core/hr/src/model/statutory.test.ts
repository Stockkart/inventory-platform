import { describe, expect, it } from 'vitest';
import { ctcMonthly, ctcPreview, pfShare, statutoryIdError } from './statutory.js';
import { EMPTY_EMPLOYEE_FORM, validateEmployeeForm } from './employee-validation.js';
import { employeeToForm, formToRequest } from './employee-form.js';
import type { EmployeeResponse } from './employee.types.js';

describe('PF, ESI and the yearly CTC (payroll statutory T6)', () => {
  it('works out the same month as the server', () => {
    // no split: PF wages above the ₹25,000 ceiling, employer PF 3,000
    expect(ctcMonthly(360000, 1, true, false)).toBe(27000);
    // Basic 40 % counts as half
    expect(
      ctcMonthly(360000, pfShare({ basicPercent: 40, hraPercent: 0, allowances: [] }), true, false),
    ).toBe(28301.88);
    expect(ctcMonthly(240000, 1, true, true)).toBe(17353.57);
    expect(ctcMonthly(360000, 1, false, false)).toBe(30000);
  });

  it('previews the employer share, leaving out ESI above ₹21,000 and anyone opted out', () => {
    const shop = { pfEnabled: true, esiEnabled: true, ptEnabled: false };
    const low = ctcPreview(240000, null, shop, null);
    expect(low.monthly).toBe(17353.57);
    expect(low.employerPf).toBe(2082);
    expect(low.employerEsi).toBe(564);

    const high = ctcPreview(360000, null, shop, null);
    expect(high).toEqual({ monthly: 27000, ctcMonth: 30000, employerPf: 3000, employerEsi: 0 });

    const optedOut = ctcPreview(360000, null, shop, { pfOptOut: true, esiOptOut: true });
    expect(optedOut).toEqual({ monthly: 30000, ctcMonth: 30000, employerPf: 0, employerEsi: 0 });
  });

  it('checks the UAN and ESI number like the server', () => {
    expect(statutoryIdError({ uan: '1002 0030 0400', esiNumber: '31-00123456' })).toBeNull();
    expect(statutoryIdError({ uan: '12345' })).toBe('UAN must have 12 digits');
    expect(statutoryIdError({ esiNumber: '12345' })).toBe('ESI number must have 10 or 17 digits');
  });
});

describe('employee form: PF, ESI and professional tax', () => {
  const employee: EmployeeResponse = {
    id: 'e1',
    code: 'EMP-001',
    name: 'Meena',
    status: 'ACTIVE',
    payHidden: false,
    statutory: { pfOptOut: false, esiOptOut: true, ptExempt: true, uan: '100200300400' },
  };

  it('round-trips the choices and ids for a caller who sees salaries', () => {
    const form = employeeToForm(employee);
    expect(form.esiOptOut).toBe(true);
    expect(form.uan).toBe('100200300400');
    const body = formToRequest(form, { creating: false, withSalaries: true });
    expect(body.statutory).toEqual({
      pfOptOut: false,
      esiOptOut: true,
      ptExempt: true,
      uan: '100200300400',
      esiNumber: null,
    });
    // without VIEW_SALARIES nothing is sent, so the server keeps what it has
    expect(formToRequest(form, { creating: false, withSalaries: false }).statutory).toBeUndefined();
  });

  it('shows the id errors on the fields', () => {
    const errors = validateEmployeeForm(
      { ...EMPTY_EMPLOYEE_FORM, name: 'Meena', joinDate: '2026-10-01', uan: '123', esiNumber: '9' },
      { creating: true, withPay: true, withPayment: true },
    );
    expect(errors.uan).toBe('UAN must have 12 digits');
    expect(errors.esiNumber).toBe('ESI number must have 10 or 17 digits');
  });
});
