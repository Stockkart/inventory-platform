import type { ChargeGst } from '@inventory-platform/product/types';
import { Select } from '@inventory-platform/ui-kit';
import { chargeGstFromValue, chargeGstOptions, chargeGstToValue } from '../lib/chargeGst';

export interface ChargeGstSelectProps {
  id?: string;
  /** The choice on screen; null when none is chosen (the vendor's usual applies). */
  value: ChargeGst | null;
  onChange: (value: ChargeGst | null) => void;
  disabled?: boolean;
  'aria-label'?: string;
  className?: string;
  /** False when the bill carries no GST: the choice is then only on / not on the invoice. */
  taxable?: boolean;
}

/** Whether the supplier charged GST on shipping or other charges, and at what rate. */
export function ChargeGstSelect({
  id,
  value,
  onChange,
  disabled,
  'aria-label': ariaLabel,
  className,
  taxable = true,
}: ChargeGstSelectProps) {
  return (
    <Select
      id={id}
      aria-label={ariaLabel}
      value={chargeGstToValue(value) || (taxable ? 'ITEM_RATES' : 'NONE')}
      onChange={(e) => onChange(chargeGstFromValue(e.target.value))}
      options={chargeGstOptions(taxable)}
      disabled={disabled}
      className={className}
    />
  );
}
