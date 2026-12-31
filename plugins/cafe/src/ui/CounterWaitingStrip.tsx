import { useState } from 'react';
import { Badge, Box, Button, Text, productChrome } from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import { payAmountText } from '../lib/paySheet';
import { orderTime } from '../lib/tableOrderView';
import { useCounterServedMutation, useCounterWaitingQuery } from '../queries/hooks';
import type { CafeCounterWaiting } from '../types/kot';

const MODE: Record<string, string> = { CASH: 'Cash', ONLINE: 'Online', CREDIT: 'Credit' };

/** "Token 14", else the customer's name, else "Paid bill". */
export function waitingName(bill: CafeCounterWaiting): string {
  if (bill.tokenNo?.trim()) return `Token ${bill.tokenNo.trim()}`;
  return bill.customerName?.trim() || 'Paid bill';
}

/** "₹45 · Cash · 11:05 am · 3 items". */
export function waitingLine(bill: CafeCounterWaiting): string {
  const parts = [payAmountText(bill.grandTotal)];
  const mode = bill.paymentMethod ? MODE[bill.paymentMethod] ?? 'Split' : '';
  if (mode) parts.push(mode);
  if (bill.paidAt) parts.push(orderTime(bill.paidAt));
  parts.push(`${bill.itemCount} item${bill.itemCount === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

/**
 * The counter's paid tokens still waiting for food (cafe-dine-in-ux I8). Paying takes a counter
 * bill off the open bills, so it stays here until Served, as a paid table guest stays on the
 * board. Nothing shows when nothing is waiting.
 */
export function CounterWaitingStrip() {
  const notify = useNotify;
  const waiting = useCounterWaitingQuery();
  const serving = useCounterServedMutation();
  const [busy, setBusy] = useState<string | null>(null);
  const bills = waiting.data ?? [];
  if (!bills.length) return null;

  const serve = (bill: CafeCounterWaiting) => {
    setBusy(bill.purchaseId);
    serving.mutate(
      { purchaseId: bill.purchaseId },
      {
        onSuccess: () => notify.success(`${waitingName(bill)} served`),
        onError: (error) =>
          notify.error(
            error instanceof Error && error.message ? error.message : 'Not marked. Try again.',
          ),
        onSettled: () => setBusy(null),
      },
    );
  };

  return (
    <Box
      role="region"
      aria-label="Paid, waiting for food"
      className={productChrome.cafeCounterWaiting}
    >
      <Text variant="caption" weight="semibold" color="secondary">
        {`Paid, waiting for food · ${bills.length}`}
      </Text>
      <Box as="ul" className={productChrome.cafeCounterWaitingList}>
        {bills.map((bill) => (
          <Box as="li" key={bill.purchaseId} className={productChrome.cafeCounterWaitingRow}>
            <Box className={productChrome.cafeCounterWaitingWho}>
              <Text as="span" weight="semibold">
                {waitingName(bill)}
              </Text>
              {bill.takeAway ? <Badge variant="warning">Take away</Badge> : null}
              <Text as="span" variant="caption" color="secondary">
                {waitingLine(bill)}
              </Text>
            </Box>
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={busy === bill.purchaseId}
              disabled={busy !== null}
              aria-label={`Served, ${waitingName(bill)}`}
              onClick={() => serve(bill)}
            >
              Served
            </Button>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
