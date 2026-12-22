import { isApiError } from '@inventory-platform/api-client';
import { FormField, Input, Stack, Text, productChrome } from '@inventory-platform/ui-kit';
import { useCashChangePreview } from '../queries/cashChange.queries';
import { formatRupees } from './paymentMethod';

export interface CashReceivedFieldProps {
  /** The cash the sale takes now (the cash leg on screen). */
  cashDue: number;
  /** What the customer handed over, as typed. Empty = exact cash. */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function parseAmount(raw: string): number | null {
  const trimmed = raw.replace(/,/g, '').trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Optional "Customer paid" for the cash part of a sale, with the Amount Refund underneath. The
 * refund is read-only and comes from the API; leave the box empty for exact cash.
 */
export function CashReceivedField({ cashDue, value, onChange, disabled }: CashReceivedFieldProps) {
  const received = parseAmount(value);
  const preview = useCashChangePreview(cashDue, received);
  const refund = preview.data?.changeReturned ?? null;
  const problem =
    received != null && preview.isError
      ? isApiError(preview.error)
        ? preview.error.message
        : 'Could not work out the refund'
      : null;

  return (
    <Stack gap="xs">
      <FormField
        label="Customer paid (optional)"
        htmlFor="checkout-cash-received"
        hint={`Cash due ${formatRupees(cashDue)}. Fill in only when the customer hands over more.`}
        error={problem ?? undefined}
      >
        <Input
          id="checkout-cash-received"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
        />
      </FormField>
      {received != null && refund != null && !problem ? (
        <Text weight="semibold" aria-live="polite" className={productChrome.tabularNums}>
          Amount refund {formatRupees(refund)}
        </Text>
      ) : null}
    </Stack>
  );
}
