import { useState } from 'react';
import type { CartResponse } from '@inventory-platform/product/types';
import { useShopVouchersQuery } from '@inventory-platform/user';
import { Button, Inline, Input, Label, Stack, Text } from '@inventory-platform/ui-kit';
import { cartApi } from '../api/cart.api';

export interface VoucherBoxProps {
  purchaseId: string;
  applied?: CartResponse['voucher'];
  /** Called with the bill as the server priced it. */
  onSaved: (cart: CartResponse) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

/** The shop's voucher on an open sale bill: type a code or press a running one. */
export function VoucherBox({ purchaseId, applied, onSaved, onError, disabled }: VoucherBoxProps) {
  const vouchers = useShopVouchersQuery().data;
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);

  if (!vouchers?.available) return null;

  const apply = async (next: string) => {
    setSaving(true);
    try {
      onSaved(await cartApi.setVoucher(purchaseId, next));
      setCode('');
    } catch (e) {
      onError?.(e instanceof Error ? e.message : 'Could not apply the voucher');
    } finally {
      setSaving(false);
    }
  };

  const busy = disabled || saving;

  if (applied) {
    return (
      <Inline gap="sm" align="center" justify="between">
        <Text>
          {applied.discount
            ? `${applied.code} takes ₹${applied.discount.toFixed(2)} off, GST included.`
            : `${applied.code} takes nothing off yet: the bill is below its minimum.`}
        </Text>
        <Button variant="ghost" disabled={busy} onClick={() => void apply('')}>
          Remove voucher
        </Button>
      </Inline>
    );
  }

  const running = vouchers.vouchers.filter((v) => v.running);
  if (running.length === 0) return null;

  return (
    <Stack gap="xs">
      <Label htmlFor={`voucher-${purchaseId}`}>Voucher code</Label>
      <Inline gap="sm">
        <Input
          id={`voucher-${purchaseId}`}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        <Button disabled={busy || !code.trim()} onClick={() => void apply(code.trim())}>
          Apply
        </Button>
      </Inline>
      <Inline gap="xs">
        {running.map((v) => (
          <Button key={v.code} variant="ghost" disabled={busy} onClick={() => void apply(v.code)}>
            {v.offerText ? `${v.code} · ${v.offerText}` : v.code}
          </Button>
        ))}
      </Inline>
    </Stack>
  );
}
