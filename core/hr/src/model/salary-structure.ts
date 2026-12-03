/**
 * Salary structure on the web (salary-structure S1–S4), mirroring the backend `SalaryStructures`:
 * a yearly CTC is paid as CTC ÷ 12; Basic is a share of the month's salary, HRA a share of Basic,
 * each allowance a fixed amount, and the Special allowance is the rest. Used for the previews; the
 * server works out the real pay.
 */
import type { PayType, SalaryStructure } from './employee.types.js';

export const MAX_ALLOWANCES = 10;
export const MAX_ALLOWANCE_NAME = 40;

/** What a shop starts from when it switches the split on. */
export const DEFAULT_SALARY_STRUCTURE: SalaryStructure = {
  enabled: true,
  basicPercent: 50,
  hraPercent: 0,
  allowances: [],
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The month's salary: a yearly CTC ÷ 12, any other amount as it is. */
export function monthlyRate(payType: PayType | null | undefined, amount: number): number {
  return payType === 'ANNUAL' ? round2(amount / 12) : amount;
}

/** "Salary per month (₹)" / "Wage per day (₹)" / "CTC per year (₹)". */
export function payAmountLabel(payType: PayType | null | undefined): string {
  if (payType === 'DAILY') return 'Wage per day (₹)';
  if (payType === 'ANNUAL') return 'CTC per year (₹)';
  return 'Salary per month (₹)';
}

export interface StructureParts {
  basic: number;
  hra: number;
  allowances: { name: string; amount: number }[];
  special: number;
}

/** The whole-month parts of `monthly`; null when Basic, HRA and the allowances exceed it. */
export function structureParts(s: SalaryStructure, monthly: number): StructureParts | null {
  const basic = round2((monthly * s.basicPercent) / 100);
  const hra = round2((basic * (s.hraPercent ?? 0)) / 100);
  const allowances = (s.allowances ?? []).map((a) => ({ name: a.name, amount: round2(a.amount) }));
  const special = round2(monthly - basic - hra - allowances.reduce((t, a) => t + a.amount, 0));
  return special < 0 ? null : { basic, hra, allowances, special };
}

/** Same rules and messages as the backend `SalaryStructures.validate`; null = fine. */
export function structureError(s: SalaryStructure): string | null {
  const basic = s.basicPercent;
  if (!Number.isInteger(basic) || basic < 1 || basic > 100) {
    return 'Basic must be from 1 to 100 percent of the salary';
  }
  const hra = s.hraPercent ?? 0;
  if (!Number.isInteger(hra) || hra < 0 || hra > 100) {
    return 'HRA must be from 0 to 100 percent of Basic';
  }
  if (basic * (100 + hra) > 10000) return 'Basic and HRA together cannot be more than the salary';
  const allowances = s.allowances ?? [];
  if (allowances.length > MAX_ALLOWANCES) return `At most ${MAX_ALLOWANCES} allowances`;
  const seen = new Set<string>();
  for (const a of allowances) {
    const name = a.name.trim();
    if (!name || name.length > MAX_ALLOWANCE_NAME) {
      return `Each allowance needs a name of up to ${MAX_ALLOWANCE_NAME} characters`;
    }
    if (seen.has(name.toLowerCase())) return `Two allowances are called ${name}`;
    seen.add(name.toLowerCase());
    if (!(a.amount > 0) || Math.round(a.amount * 100) !== a.amount * 100) {
      return `${name} must be more than 0, in rupees and paise`;
    }
  }
  return null;
}

/**
 * Under the labour codes PF, gratuity and bonus are worked out on at least half of pay: a Basic
 * below 50 % gets this note (it matters once PF is switched on).
 */
export function basicBelowHalfNote(s: SalaryStructure): string | null {
  return s.basicPercent < 50
    ? 'Basic is below half of the salary. Under the labour codes, PF and gratuity are worked out on at least half of pay, so they will not follow Basic alone.'
    : null;
}
