import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SALARY_STRUCTURE,
  basicBelowHalfNote,
  monthlyRate,
  payAmountLabel,
  structureError,
  structureParts,
} from './salary-structure.js';
import { formatPay } from './format.js';
import { PAY_TYPE_LABELS } from './labels.js';

describe('salary structure (salary-structure S1–S3)', () => {
  it('pays a yearly CTC as CTC ÷ 12 and other amounts as they are', () => {
    expect(monthlyRate('ANNUAL', 360000)).toBe(30000);
    expect(monthlyRate('ANNUAL', 100000)).toBe(8333.33);
    expect(monthlyRate('MONTHLY', 14500)).toBe(14500);
    expect(monthlyRate('DAILY', 600)).toBe(600);
  });

  it('labels the amount and the pay type for a yearly CTC', () => {
    expect(payAmountLabel('ANNUAL')).toBe('CTC per year (₹)');
    expect(payAmountLabel('MONTHLY')).toBe('Salary per month (₹)');
    expect(payAmountLabel('DAILY')).toBe('Wage per day (₹)');
    expect(PAY_TYPE_LABELS.ANNUAL).toBe('Yearly CTC');
    expect(formatPay('ANNUAL', 360000)).toBe('₹3,60,000.00 a year');
  });

  it('splits a month into Basic, HRA of Basic, fixed allowances and the rest', () => {
    const parts = structureParts(
      {
        basicPercent: 50,
        hraPercent: 40,
        allowances: [{ name: 'Conveyance', amount: 1600 }],
      },
      20000,
    );
    expect(parts).toEqual({
      basic: 10000,
      hra: 4000,
      allowances: [{ name: 'Conveyance', amount: 1600 }],
      special: 4400,
    });
  });

  it('puts the paise rounding in the Special allowance so the parts add up', () => {
    const parts = structureParts({ basicPercent: 33, hraPercent: 33, allowances: [] }, 8333.33);
    if (!parts) throw new Error('expected a split');
    const total = parts.basic + parts.hra + parts.special;
    expect(Math.round(total * 100)).toBe(833333);
  });

  it('does not split when the fixed parts come to more than the salary', () => {
    expect(
      structureParts(
        { basicPercent: 50, hraPercent: 50, allowances: [{ name: 'Food', amount: 6000 }] },
        20000,
      ),
    ).toBeNull();
  });

  it('checks the structure with the same rules as the server', () => {
    expect(structureError(DEFAULT_SALARY_STRUCTURE)).toBeNull();
    expect(structureError({ basicPercent: 0, hraPercent: 0, allowances: [] })).toMatch(/Basic/);
    expect(structureError({ basicPercent: 40.5, hraPercent: 0, allowances: [] })).toMatch(/Basic/);
    expect(structureError({ basicPercent: 50, hraPercent: 101, allowances: [] })).toMatch(/HRA/);
    expect(structureError({ basicPercent: 80, hraPercent: 50, allowances: [] })).toBe(
      'Basic and HRA together cannot be more than the salary',
    );
    expect(
      structureError({ basicPercent: 50, hraPercent: 0, allowances: [{ name: ' ', amount: 1 }] }),
    ).toMatch(/needs a name/);
    expect(
      structureError({
        basicPercent: 50,
        hraPercent: 0,
        allowances: [
          { name: 'Food', amount: 1 },
          { name: 'food', amount: 2 },
        ],
      }),
    ).toBe('Two allowances are called food');
    expect(
      structureError({
        basicPercent: 50,
        hraPercent: 0,
        allowances: [{ name: 'Food', amount: 0 }],
      }),
    ).toMatch(/more than 0/);
    expect(
      structureError({
        basicPercent: 50,
        hraPercent: 0,
        allowances: [{ name: 'Food', amount: 1.005 }],
      }),
    ).toMatch(/rupees and paise/);
    const eleven = Array.from({ length: 11 }, (_, i) => ({ name: `A${i}`, amount: 1 }));
    expect(structureError({ basicPercent: 50, hraPercent: 0, allowances: eleven })).toBe(
      'At most 10 allowances',
    );
  });

  it('notes a Basic below half of pay (labour codes)', () => {
    expect(basicBelowHalfNote({ basicPercent: 40, hraPercent: 0, allowances: [] })).toMatch(
      /labour codes/,
    );
    expect(basicBelowHalfNote({ basicPercent: 50, hraPercent: 0, allowances: [] })).toBeNull();
  });
});
