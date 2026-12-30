/**
 * Payslip template defaults, limits and labels (payslip-template T1, P3–P6). The defaults are
 * today's payslip, the same as `PayslipTemplates.withDefaults` on the server.
 */
import type {
  HrSettingsResponse,
  PayslipAccent,
  PayslipLayout,
  PayslipSections,
  PayslipTemplate,
} from './settings.types';

/** Server limits (`HrSettingsValidator`), counted after trimming. */
export const MAX_PAYSLIP_TITLE = 40;
export const MAX_PAYSLIP_HEADER_NOTE = 100;
export const MAX_PAYSLIP_FOOTER_NOTE = 300;

export const DEFAULT_PAYSLIP_TITLE = 'Payslip';

/** Today's sections shown; join date and bank account hidden (P5). */
export const DEFAULT_PAYSLIP_SECTIONS: PayslipSections = {
  shopAddress: true,
  designation: true,
  joinDate: false,
  bankAccount: false,
  statutoryIds: true,
  dayCounts: true,
  employerContributions: true,
  advanceBalance: true,
  amountInWords: true,
  paymentNote: true,
};

/** Today's payslip (P7): Standard, grey, no pictures, title "Payslip", no notes. */
export const DEFAULT_PAYSLIP_TEMPLATE: PayslipTemplate = {
  layout: 'STANDARD',
  accent: 'GREY',
  showLogo: false,
  showSignature: false,
  sections: DEFAULT_PAYSLIP_SECTIONS,
  title: DEFAULT_PAYSLIP_TITLE,
  headerNote: null,
  footerNote: null,
};

export const PAYSLIP_LAYOUT_OPTIONS: ReadonlyArray<{ value: PayslipLayout; label: string }> = [
  { value: 'STANDARD', label: 'Standard' },
  { value: 'COMPACT', label: 'Compact' },
];

/** The colours as the payslip prints them (`PayslipAccent` on the server). */
export const PAYSLIP_ACCENTS: ReadonlyArray<{ value: PayslipAccent; label: string; hex: string }> =
  [
    { value: 'GREY', label: 'Grey', hex: '#6B6B6B' },
    { value: 'NAVY', label: 'Navy', hex: '#1F3A68' },
    { value: 'GREEN', label: 'Green', hex: '#1E6B3A' },
    { value: 'MAROON', label: 'Maroon', hex: '#7A1F2B' },
    { value: 'PURPLE', label: 'Purple', hex: '#5B2A86' },
  ];

/** The show/hide switches, in the order the payslip prints them. */
export const PAYSLIP_SECTION_LABELS: ReadonlyArray<{ key: keyof PayslipSections; label: string }> =
  [
    { key: 'shopAddress', label: 'Shop address' },
    { key: 'designation', label: 'Designation' },
    { key: 'joinDate', label: 'Join date' },
    { key: 'bankAccount', label: 'Payment method and last 4 digits of the bank account' },
    { key: 'statutoryIds', label: 'UAN and ESI number' },
    { key: 'dayCounts', label: 'Day counts' },
    { key: 'employerContributions', label: 'What the employer pays for PF and ESI' },
    { key: 'advanceBalance', label: 'Advance still owed' },
    { key: 'amountInWords', label: 'Net pay in words' },
    { key: 'paymentNote', label: 'Payment date' },
  ];

/** The saved template with every field filled in (an older backend sends none). */
export function payslipTemplateOf(settings: HrSettingsResponse): PayslipTemplate {
  const t = settings.payslip;
  return {
    ...DEFAULT_PAYSLIP_TEMPLATE,
    ...(t ?? {}),
    sections: { ...DEFAULT_PAYSLIP_SECTIONS, ...(t?.sections ?? {}) },
    title: t?.title?.trim() ? t.title : DEFAULT_PAYSLIP_TITLE,
    headerNote: t?.headerNote ?? null,
    footerNote: t?.footerNote ?? null,
  };
}

/** What is sent: texts trimmed, a blank note left out (a blank title prints "Payslip"). */
export function payslipTemplateToSend(t: PayslipTemplate): PayslipTemplate {
  const note = (v: string | null | undefined) => (v?.trim() ? v.trim() : null);
  return {
    ...t,
    title: t.title.trim(),
    headerNote: note(t.headerNote),
    footerNote: note(t.footerNote),
  };
}

/** The first text over its limit, as a message; null when all fit. */
export function payslipTextError(t: PayslipTemplate): string | null {
  const len = (v: string | null | undefined) => [...(v ?? '').trim()].length;
  if (len(t.title) > MAX_PAYSLIP_TITLE) {
    return `The title can be at most ${MAX_PAYSLIP_TITLE} characters`;
  }
  if (len(t.headerNote) > MAX_PAYSLIP_HEADER_NOTE) {
    return `The note under the header can be at most ${MAX_PAYSLIP_HEADER_NOTE} characters`;
  }
  if (len(t.footerNote) > MAX_PAYSLIP_FOOTER_NOTE) {
    return `The footer note can be at most ${MAX_PAYSLIP_FOOTER_NOTE} characters`;
  }
  return null;
}
