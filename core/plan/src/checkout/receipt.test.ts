import { describe, expect, it, vi } from 'vitest';
import type { PlanOrderResultResponse } from '@inventory-platform/plan/types';
import { buildReceiptHtml, openReceiptPrintWindow } from './receipt';

function order(overrides: Partial<PlanOrderResultResponse> = {}): PlanOrderResultResponse {
  return {
    orderId: 'o1',
    status: 'FULFILLED',
    phase: 'FULFILLED',
    result: 'SUCCESS',
    message: 'ok',
    polling: false,
    provider: 'razorpay',
    transactionId: 'pay_ABC',
    paymentMethod: 'upi',
    createdAt: '2026-12-03T07:27:00Z',
    paidAt: '2026-12-03T07:28:00Z',
    planName: 'Professional',
    addOnOnly: false,
    durationMonths: 12,
    items: [
      {
        type: 'PLAN',
        code: 'PRO',
        name: 'Pro plan',
        quantity: 1,
        unitPrice: 4999,
        discount: 500,
        voucherCode: null,
        walletCredit: null,
        lineTotal: 4499,
      },
    ],
    subtotal: 4999,
    discountTotal: 500,
    walletCredit: 99,
    upgradeCredit: null,
    upgradeFromPlanName: null,
    amount: 4400,
    currency: 'INR',
    validTill: '2027-12-02T00:00:00Z',
    retryPlanId: null,
    refundedAmount: null,
    refundedAt: null,
    taxableAmount: null,
    gstAmount: null,
    gstRatePercent: null,
    ...overrides,
  } as PlanOrderResultResponse;
}

describe('buildReceiptHtml', () => {
  it('has the transaction id, bought lines, credits and the total paid as the API sent them, and no order id', () => {
    const html = buildReceiptHtml(order({ orderId: 'mongo_order_id_1' }));

    expect(html).toContain('Payment receipt');
    expect(html).toContain('Transaction ID');
    expect(html).toContain('pay_ABC');
    expect(html).not.toContain('mongo_order_id_1');
    expect(html).not.toContain('Order ID');
    expect(html).toContain('Pro plan × 1');
    expect(html).toContain('₹4,499.00');
    expect(html).toContain('−₹500.00');
    expect(html).toContain('−₹99.00');
    expect(html).toContain('Total paid');
    expect(html).toContain('₹4,400.00');
    expect(html).toContain('Plan valid till');
  });

  it('says Paid from wallet when no gateway was involved', () => {
    const html = buildReceiptHtml(order({ provider: 'wallet', transactionId: null }));

    expect(html).toContain('Paid from wallet');
    expect(html).not.toContain('pay_ABC');
  });

  it('shows the GST rows only when the API sent the split', () => {
    expect(buildReceiptHtml(order())).not.toContain('Taxable value');

    const html = buildReceiptHtml(
      order({ taxableAmount: 3728.81, gstAmount: 671.19, gstRatePercent: 18 }),
    );
    expect(html).toContain('Taxable value');
    expect(html).toContain('₹3,728.81');
    expect(html).toContain('GST (18%)');
    expect(html).toContain('₹671.19');
  });

  it('escapes anything that came from the order, such as a line name', () => {
    const html = buildReceiptHtml(
      order({
        items: [
          {
            type: 'ADDON',
            code: 'X',
            name: '<script>alert(1)</script>',
            quantity: 1,
            unitPrice: 1,
            discount: 0,
            voucherCode: null,
            walletCredit: null,
            lineTotal: 1,
          },
        ],
      }),
    );

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('always carries the maker credit line', () => {
    expect(buildReceiptHtml(order())).toContain('stockkart.co.in');
  });
});

describe('openReceiptPrintWindow', () => {
  it('writes the receipt into a new window and prints it', () => {
    const win = {
      document: { open: vi.fn(), write: vi.fn(), close: vi.fn() },
      print: vi.fn(),
      focus: vi.fn(),
    };
    vi.stubGlobal('window', { open: vi.fn(() => win) });

    openReceiptPrintWindow(order());

    expect(win.document.write).toHaveBeenCalledWith(expect.stringContaining('Payment receipt'));
    expect(win.print).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('tells the shop when the pop-up is blocked instead of failing silently', () => {
    vi.stubGlobal('window', { open: vi.fn(() => null) });

    expect(() => openReceiptPrintWindow(order())).toThrow(/pop-up/i);
    vi.unstubAllGlobals();
  });
});
