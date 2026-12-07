import { useEffect, useRef, useState } from 'react';
import type {
  CartResponse,
  ChargeGst,
  SaleChargesFields as Fields,
} from '@inventory-platform/product/types';
import {
  Box,
  Inline,
  Input,
  InputGroup,
  inputGroupClasses,
  Label,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { cartApi } from '../api/cart.api';
import { chargeOnInvoice } from '../lib/chargeGst';
import { ChargeGstSelect } from './ChargeGstSelect';

export interface SaleChargesFieldsProps {
  purchaseId: string;
  /** The open bill as last read; its charge fields seed the inputs. */
  bill: Fields;
  /** Called with the bill as the server returns it after every save. */
  onSaved: (cart: CartResponse) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
  /** Stack the two fields (narrow panels); side by side otherwise. */
  stacked?: boolean;
  /** True on an estimate: charges are simply added, there is nothing to pick. */
  estimate?: boolean;
}

const SAVE_DELAY_MS = 400;

function amountText(value: number | null | undefined): string {
  return value == null || value === 0 ? '' : String(value);
}

function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return 0;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

/**
 * Delivery charge and other charges on an open sale bill, each as one field: the amount on the
 * left, how GST is charged on it on the right (shown once there is an amount, and only when the
 * bill carries GST at all). The amount saves after a short pause in typing, the GST choice at
 * once; the totals shown around it always come from the server's reply, never from the screen.
 */
export function SaleChargesFields({
  purchaseId,
  bill,
  onSaved,
  onError,
  disabled,
  stacked,
  estimate = false,
}: SaleChargesFieldsProps) {
  const [delivery, setDelivery] = useState(amountText(bill.deliveryCharge));
  const [other, setOther] = useState(amountText(bill.otherCharges));
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ delivery, other });
  latest.current = { delivery, other };

  // A fresh bill from the server (another tab, a quotation switch) re-seeds the inputs, unless the
  // cashier is mid-typing on this one.
  useEffect(() => {
    if (timer.current) return;
    setDelivery(amountText(bill.deliveryCharge));
    setOther(amountText(bill.otherCharges));
  }, [purchaseId, bill.deliveryCharge, bill.otherCharges]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const save = async (patch: {
    deliveryCharge?: number;
    otherCharges?: number;
    deliveryChargeGst?: ChargeGst;
    otherChargesGst?: ChargeGst;
  }) => {
    setSaving(true);
    try {
      const cart = await cartApi.updateCharges({ purchaseId, ...patch });
      onSaved(cart);
    } catch (e) {
      onError?.(e instanceof Error ? e.message : 'Could not save the charges');
    } finally {
      setSaving(false);
    }
  };

  const scheduleAmountSave = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const d = parseAmount(latest.current.delivery);
      const o = parseAmount(latest.current.other);
      if (d == null || o == null) return;
      if ((bill.deliveryCharge ?? 0) === d && (bill.otherCharges ?? 0) === o) return;
      void save({ deliveryCharge: d, otherCharges: o });
    }, SAVE_DELAY_MS);
  };

  // The choice: on a taxable bill, taxed on the invoice or recorded only; without GST, on or not
  // on the invoice; on an estimate there is no choice at all.
  const taxable = bill.taxApplicable !== false;
  const busy = disabled || saving;

  const field = (
    id: string,
    label: string,
    value: string,
    setValue: (v: string) => void,
    gst: ChargeGst | null | undefined,
    source: Fields['deliveryChargeGstSource'],
    onGst: (g: ChargeGst | null) => void,
  ) => {
    const amount = parseAmount(value);
    const showGst = !estimate && amount != null && amount > 0;
    const offInvoice = showGst && !chargeOnInvoice(gst);
    return (
      <Stack gap="xs" className={stacked ? undefined : undefined}>
        <Label htmlFor={id}>{label}</Label>
        <InputGroup hasError={amount == null}>
          <Input
            id={id}
            type="text"
            inputMode="decimal"
            value={value}
            placeholder="0"
            disabled={disabled}
            aria-invalid={amount == null || undefined}
            onChange={(e) => {
              setValue(e.target.value);
              scheduleAmountSave();
            }}
            className={inputGroupClasses.main}
          />
          {showGst ? (
            <ChargeGstSelect
              id={`${id}Gst`}
              aria-label={`GST on ${label.toLowerCase()}`}
              value={gst ?? null}
              onChange={onGst}
              disabled={busy}
              taxable={taxable}
              className={inputGroupClasses.addon}
            />
          ) : null}
        </InputGroup>
        {offInvoice ? (
          <Text variant="caption" color="secondary">
            Recorded only: not in the bill total, not on the invoice
          </Text>
        ) : showGst && source === 'SHOP' ? (
          <Text variant="caption" color="secondary">
            As last time
          </Text>
        ) : null}
      </Stack>
    );
  };

  const deliveryField = field(
    'saleDeliveryCharge',
    'Delivery charge',
    delivery,
    setDelivery,
    bill.deliveryChargeGst,
    bill.deliveryChargeGstSource,
    (g) => void save({ deliveryChargeGst: g ?? { mode: 'NONE' } }),
  );
  const otherField = field(
    'saleOtherCharges',
    'Other charges',
    other,
    setOther,
    bill.otherChargesGst,
    bill.otherChargesGstSource,
    (g) => void save({ otherChargesGst: g ?? { mode: 'NONE' } }),
  );

  if (stacked) {
    return (
      <Stack gap="sm" data-sale-charges="">
        {deliveryField}
        {otherField}
      </Stack>
    );
  }
  return (
    <Inline gap="sm" align="start" width="full" data-sale-charges="">
      <Box flex="1">{deliveryField}</Box>
      <Box flex="1">{otherField}</Box>
    </Inline>
  );
}
