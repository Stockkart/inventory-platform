/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CartResponse, SaleChargesFields as Fields } from '@inventory-platform/product/types';
import { SaleChargesFields } from './SaleChargesFields';

const api = vi.hoisted(() => ({ updateCharges: vi.fn() }));
vi.mock('../api/cart.api', () => ({ cartApi: api }));

/**
 * The amount saves after a pause in typing, the GST choice at once, and every save hands the
 * server's bill back to the page. The picker only shows when there is an amount and the bill
 * carries GST.
 */
function bill(overrides: Partial<Fields> = {}): Fields {
  return {
    deliveryCharge: null,
    otherCharges: null,
    deliveryChargeGst: { mode: 'ITEM_RATES' },
    otherChargesGst: { mode: 'ITEM_RATES' },
    deliveryChargeGstSource: 'DEFAULT',
    otherChargesGstSource: 'DEFAULT',
    chargesTax: null,
    taxApplicable: true,
    ...overrides,
  };
}

const reply = { purchaseId: 'p1', grandTotal: 1239 } as unknown as CartResponse;

beforeEach(() => {
  vi.useFakeTimers();
  api.updateCharges.mockReset();
  api.updateCharges.mockResolvedValue(reply);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('SaleChargesFields', () => {
  it('saves the typed amount after a pause, not on every keystroke', async () => {
    const onSaved = vi.fn();
    render(<SaleChargesFields purchaseId="p1" bill={bill()} onSaved={onSaved} />);
    const input = screen.getByLabelText('Delivery charge');
    fireEvent.change(input, { target: { value: '5' } });
    fireEvent.change(input, { target: { value: '50' } });
    expect(api.updateCharges).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(450);
    expect(api.updateCharges).toHaveBeenCalledTimes(1);
    expect(api.updateCharges).toHaveBeenCalledWith({
      purchaseId: 'p1',
      deliveryCharge: 50,
      otherCharges: 0,
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(onSaved).toHaveBeenCalledWith(reply);
  });

  it('shows the GST picker once there is an amount and saves a pick at once', async () => {
    render(
      <SaleChargesFields
        purchaseId="p1"
        bill={bill({ deliveryCharge: 50 })}
        onSaved={() => undefined}
      />,
    );
    expect(screen.queryByRole('button', { name: 'GST on other charges' })).toBeNull();
    const picker = screen.getByRole('button', { name: 'GST on delivery charge' });
    expect(picker).toHaveTextContent("On invoice · items' rates");

    fireEvent.click(picker);
    fireEvent.click(screen.getByRole('option', { name: 'On invoice · 18%' }));
    expect(api.updateCharges).toHaveBeenCalledWith({
      purchaseId: 'p1',
      deliveryChargeGst: { mode: 'FIXED', ratePct: 18 },
    });
  });

  it('offers only on/not on invoice without GST, none on an estimate, and says when remembered', () => {
    const { unmount } = render(
      <SaleChargesFields
        purchaseId="p1"
        bill={bill({
          deliveryCharge: 50,
          taxApplicable: false,
          deliveryChargeGst: { mode: 'NONE' },
        })}
        onSaved={() => undefined}
      />,
    );
    expect(screen.getByLabelText('Delivery charge')).toHaveValue('50');
    const plain = screen.getByRole('button', { name: 'GST on delivery charge' });
    expect(plain).toHaveTextContent('On invoice');
    fireEvent.click(plain);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'On invoice',
      'Not on invoice (recorded only)',
    ]);
    unmount();

    const estimate = render(
      <SaleChargesFields
        purchaseId="p1"
        bill={bill({ deliveryCharge: 50 })}
        onSaved={() => undefined}
        estimate
      />,
    );
    expect(screen.queryByRole('button', { name: 'GST on delivery charge' })).toBeNull();
    estimate.unmount();

    render(
      <SaleChargesFields
        purchaseId="p1"
        bill={bill({ otherCharges: 100, otherChargesGstSource: 'SHOP' })}
        onSaved={() => undefined}
      />,
    );
    expect(screen.getByText('As last time')).toBeInTheDocument();
  });

  it('explains a charge recorded only', () => {
    render(
      <SaleChargesFields
        purchaseId="p1"
        bill={bill({ deliveryCharge: 50, deliveryChargeGst: { mode: 'OFF_INVOICE' } })}
        onSaved={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: 'GST on delivery charge' })).toHaveTextContent(
      'Not on invoice (recorded only)',
    );
    expect(screen.getByText(/Recorded only: not in the bill total/)).toBeInTheDocument();
  });

  it('does not save an amount the server already has', async () => {
    render(
      <SaleChargesFields
        purchaseId="p1"
        bill={bill({ deliveryCharge: 50 })}
        onSaved={() => undefined}
      />,
    );
    const input = screen.getByLabelText('Delivery charge');
    fireEvent.change(input, { target: { value: '50' } });
    await vi.advanceTimersByTimeAsync(450);
    expect(api.updateCharges).not.toHaveBeenCalled();
  });
});
