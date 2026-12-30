import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAYSLIP_TEMPLATE,
  payslipTemplateOf,
  payslipTemplateToSend,
  payslipTextError,
} from './payslip-template';

describe('payslip template (payslip-template T1)', () => {
  it("is today's payslip when the server sends none or only some of it", () => {
    expect(payslipTemplateOf({ saved: false })).toEqual(DEFAULT_PAYSLIP_TEMPLATE);
    const partial = payslipTemplateOf({
      saved: true,
      payslip: { ...DEFAULT_PAYSLIP_TEMPLATE, title: '  ', sections: { joinDate: true } as never },
    });
    expect(partial.title).toBe('Payslip');
    expect(partial.sections).toEqual({ ...DEFAULT_PAYSLIP_TEMPLATE.sections, joinDate: true });
  });

  it('sends trimmed texts and leaves blank notes out', () => {
    expect(
      payslipTemplateToSend({
        ...DEFAULT_PAYSLIP_TEMPLATE,
        title: ' Salary slip ',
        headerNote: '   ',
        footerNote: ' Ask HR ',
      }),
    ).toEqual({
      ...DEFAULT_PAYSLIP_TEMPLATE,
      title: 'Salary slip',
      headerNote: null,
      footerNote: 'Ask HR',
    });
  });

  it('counts the texts after trimming, as the server does', () => {
    expect(payslipTextError({ ...DEFAULT_PAYSLIP_TEMPLATE, title: ` ${'x'.repeat(40)} ` })).toBe(
      null,
    );
    expect(payslipTextError({ ...DEFAULT_PAYSLIP_TEMPLATE, title: 'x'.repeat(41) })).toMatch(
      /title can be at most 40/,
    );
    expect(payslipTextError({ ...DEFAULT_PAYSLIP_TEMPLATE, headerNote: 'x'.repeat(101) })).toMatch(
      /under the header can be at most 100/,
    );
    expect(payslipTextError({ ...DEFAULT_PAYSLIP_TEMPLATE, footerNote: 'x'.repeat(300) })).toBe(
      null,
    );
  });
});
