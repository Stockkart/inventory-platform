import type { ChargeGst } from '@inventory-platform/product/types';
import { Select } from '@inventory-platform/ui-kit';
import { CHARGE_GST_OPTIONS, chargeGstFromValue, chargeGstToValue } from '../lib/chargeGst';

export interface ChargeGstSelectProps {
  id?: string;
  /** The choice on screen; null when none is chosen (the vendor's usual applies). */
  value: ChargeGst | null;
  onChange: (value: ChargeGst | null) => void;
  disabled?: boolean;
  'aria-label'?: string;
  className?: string;
}

/** Whether the supplier charged GST on shipping or other charges, and at what rate. */
export function ChargeGstSelect({
  id,
  value,
  onChange,
  disabled,
  'aria-label': ariaLabel,
  className,
}: ChargeGstSelectProps) {
  return (
    <Select
      id={id}
      aria-label={ariaLabel}
      value={chargeGstToValue(value) || 'NONE'}
      onChange={(e) => onChange(chargeGstFromValue(e.target.value))}
      options={CHARGE_GST_OPTIONS}
      disabled={disabled}
      className={className}
    />
  );
}
