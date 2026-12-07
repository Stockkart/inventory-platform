import type { ChargeGst } from '@inventory-platform/product/types';
import { Input, InputGroup, inputGroupClasses } from '@inventory-platform/ui-kit';
import { ChargeGstSelect } from './ChargeGstSelect';

export interface ChargeAmountFieldProps {
  /** Id of the amount input; the GST picker gets `${id}Gst`. */
  id: string;
  amount: string;
  onAmountChange: (value: string) => void;
  /** The GST choice shown; null when none is chosen (the vendor's usual applies). */
  gst: ChargeGst | null;
  onGstChange: (value: ChargeGst | null) => void;
  /** Label for the GST picker read by screen readers, e.g. "GST on shipping". */
  gstLabel: string;
  disabled?: boolean;
  /** False when the bill carries no GST (only on / not on the invoice to pick). */
  taxable?: boolean;
  /** True on an estimate: the charge is simply added, nothing to pick. */
  hideChoice?: boolean;
}

/**
 * A charge on a vendor bill (shipping, other charges) as one field: the amount on the left and,
 * once an amount is typed, how the supplier charged GST on it on the right. Keeps the form grid
 * even: a charge with GST is still one row high.
 */
export function ChargeAmountField({
  id,
  amount,
  onAmountChange,
  gst,
  onGstChange,
  gstLabel,
  disabled,
  taxable = true,
  hideChoice = false,
}: ChargeAmountFieldProps) {
  const amountNumber = Number(amount);
  const hasAmount = amount.trim() !== '' && Number.isFinite(amountNumber) && amountNumber > 0;
  return (
    <InputGroup>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={amount}
        onChange={(e) => onAmountChange(e.target.value)}
        placeholder="0"
        disabled={disabled}
        className={inputGroupClasses.main}
      />
      {hasAmount && !hideChoice ? (
        <ChargeGstSelect
          id={`${id}Gst`}
          aria-label={gstLabel}
          value={gst}
          onChange={onGstChange}
          disabled={disabled}
          taxable={taxable}
          className={inputGroupClasses.addon}
        />
      ) : null}
    </InputGroup>
  );
}
