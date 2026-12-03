/**
 * PF, ESI and professional tax on the web (payroll statutory T1–T6), for labels and the yearly
 * CTC preview only: the server works out the real amounts with the rates in force on each month's
 * last day (`StatutoryRates`). Mirrors `StatutoryCalculator.ctcMonthly`.
 */
import type { EmployeeStatutory, SalaryStructure } from './employee.types.js';
import type { ProfessionalTaxState, StatutorySettings } from './settings.types.js';

/** PF wage ceiling from 17 Sep 2026. */
export const PF_CEILING = 25000;
/** Employee and employer PF, each, as a share of PF wages. */
export const PF_RATE = 0.12;
/** ESI covers a month's salary up to this. */
export const ESI_LIMIT = 21000;
export const ESI_EMPLOYEE_RATE = 0.0075;
export const ESI_EMPLOYER_RATE = 0.0325;

export const PT_STATE_LABELS: Record<ProfessionalTaxState, string> = {
  KARNATAKA: 'Karnataka',
  MAHARASHTRA: 'Maharashtra',
};

/** One line per state for the settings card. */
export const PT_STATE_SLABS: Record<ProfessionalTaxState, string> = {
  KARNATAKA: '₹200 a month from ₹25,000 of pay, ₹300 in February.',
  MAHARASHTRA:
    '₹175 a month above ₹7,500 and ₹200 above ₹10,000 (₹300 in February). Women up to ₹25,000 pay none: tick "No professional tax" for them.',
};

/** The share of the month's pay PF is worked out on: Basic %, at least half; all without a split. */
export function pfShare(structure: SalaryStructure | null | undefined): number {
  if (!structure || structure.basicPercent == null) return 1;
  return Math.max(structure.basicPercent / 100, 0.5);
}

const down2 = (n: number) => Math.floor(n * 100 + 1e-7) / 100;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** A yearly CTC's month: 12 × (month + employer PF + employer ESI) = CTC (`ctcMonthly`). */
export function ctcMonthly(ctc: number, share: number, pf: boolean, esi: boolean): number {
  const target = ctc / 12;
  if (!pf && !esi) return round2(target);
  const e = esi ? ESI_EMPLOYER_RATE : 0;
  const p = pf ? PF_RATE : 0;
  let m = target / (1 + e + p * share);
  if (pf && share * m > PF_CEILING) m = (target - p * PF_CEILING) / (1 + e);
  return down2(Math.max(m, 0));
}

export interface CtcPreview {
  /** The month's salary. */
  monthly: number;
  /** CTC ÷ 12. */
  ctcMonth: number;
  employerPf: number;
  employerEsi: number;
}

/**
 * The preview under the CTC field. ESI is counted when the shop has it on, the person is not
 * opted out and the month comes within the ESI limit (the server also keeps ESI until the
 * half-year ends after a raise).
 */
export function ctcPreview(
  ctc: number,
  structure: SalaryStructure | null | undefined,
  shop: StatutorySettings | null | undefined,
  person: EmployeeStatutory | null | undefined,
): CtcPreview {
  const pf = Boolean(shop?.pfEnabled) && !person?.pfOptOut;
  const esiOn = Boolean(shop?.esiEnabled) && !person?.esiOptOut;
  const share = pfShare(structure);
  const withEsi = ctcMonthly(ctc, share, pf, esiOn);
  const esi = esiOn && withEsi <= ESI_LIMIT;
  const monthly = esi || !esiOn ? withEsi : ctcMonthly(ctc, share, pf, false);
  const employerPf = pf ? Math.round(PF_RATE * Math.min(share * monthly, PF_CEILING)) : 0;
  const employerEsi = esi ? Math.ceil(ESI_EMPLOYER_RATE * monthly) : 0;
  return { monthly, ctcMonth: round2(ctc / 12), employerPf, employerEsi };
}

/** UAN: 12 digits; ESI number: 10 or 17. Spaces and dashes allowed. Same messages as the server. */
export function statutoryIdError(person: EmployeeStatutory | null | undefined): string | null {
  const uan = person?.uan?.replace(/[\s-]/g, '') ?? '';
  if (uan && !/^\d{12}$/.test(uan)) return 'UAN must have 12 digits';
  const esi = person?.esiNumber?.replace(/[\s-]/g, '') ?? '';
  if (esi && !/^(\d{10}|\d{17})$/.test(esi)) return 'ESI number must have 10 or 17 digits';
  return null;
}
