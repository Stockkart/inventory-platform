/** @vitest-environment jsdom */
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ChargeGst } from '@inventory-platform/product/types';
import { ChargeAmountField } from './ChargeAmountField';

/**
 * The amount and the GST choice sit in one field. The choice only appears once there is an
 * amount to tax, and picking a rate reaches the parent as the structured `ChargeGst`.
 */
function Harness({
  initialAmount = '',
  onGstChange = () => undefined,
}: {
  initialAmount?: string;
  onGstChange?: (gst: ChargeGst | null) => void;
}) {
  const [amount, setAmount] = useState(initialAmount);
  const [gst, setGst] = useState<ChargeGst | null>(null);
  return (
    <ChargeAmountField
      id="shipping"
      amount={amount}
      onAmountChange={setAmount}
      gst={gst}
      onGstChange={(next) => {
        setGst(next);
        onGstChange(next);
      }}
      gstLabel="GST on shipping"
    />
  );
}

afterEach(cleanup);

describe('ChargeAmountField', () => {
  it('shows the GST choice only once an amount above zero is typed', () => {
    render(<Harness />);
    expect(screen.queryByRole('button', { name: 'GST on shipping' })).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '0' } });
    expect(screen.queryByRole('button', { name: 'GST on shipping' })).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '200' } });
    expect(screen.getByRole('button', { name: 'GST on shipping' })).toHaveTextContent(
      "On invoice · items' rates",
    );
  });

  it('hides the choice again when the amount is cleared', () => {
    render(<Harness initialAmount="150" />);
    expect(screen.getByRole('button', { name: 'GST on shipping' })).toBeInTheDocument();
    fireEvent.change(screen.getByDisplayValue('150'), { target: { value: '' } });
    expect(screen.queryByRole('button', { name: 'GST on shipping' })).toBeNull();
  });

  it('reports a picked rate as a structured choice', () => {
    const onGstChange = vi.fn();
    render(<Harness initialAmount="150" onGstChange={onGstChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'GST on shipping' }));
    fireEvent.click(screen.getByRole('option', { name: 'On invoice · 18%' }));
    expect(onGstChange).toHaveBeenCalledWith({ mode: 'FIXED', ratePct: 18 });
    expect(screen.getByRole('button', { name: 'GST on shipping' })).toHaveTextContent(
      'On invoice · 18%',
    );
  });

  it('uses the amount id for the input and a derived id for the choice', () => {
    render(<Harness initialAmount="150" />);
    expect(screen.getByDisplayValue('150')).toHaveAttribute('id', 'shipping');
    expect(screen.getByRole('button', { name: 'GST on shipping' })).toHaveAttribute(
      'id',
      'shippingGst',
    );
  });
});
