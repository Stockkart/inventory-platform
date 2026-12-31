interface BillLine {
  quantity: number;
  baseQuantity?: number | null;
  unitFactor?: number | null;
  kotSentQuantity?: number | null;
}

interface TableBill {
  items?: readonly BillLine[] | null;
  grandTotal?: number | null;
  prepaidAmount?: number | null;
  amountToCollect?: number | null;
}

/** The one main button of Sell on a table (cafe-dine-in-ux C1). */
export type TableMainAction =
  | { kind: 'add'; label: string; caption: null }
  /** `caption` says how much is new, only when the kitchen already has part of the bill (C7). */
  | { kind: 'send'; label: string; caption: string | null }
  | { kind: 'pay'; label: string; caption: null; amount: number }
  /** Everything is sent and nothing is due (the guest paid from the table): the payment page closes it. */
  | { kind: 'close'; label: string; caption: null };

const roundMoney = (n: number) => Math.round(n * 100) / 100;

/** "₹860" for whole rupees, "₹195.50" otherwise, as the pay sheet writes it. */
function rupees(amount: number): string {
  const rounded = roundMoney(amount);
  return `₹${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)}`;
}

/** What the counter still collects, read as the pay sheet and the payment page read it. */
function amountDue(bill: TableBill): number {
  const due = bill.prepaidAmount != null ? bill.amountToCollect ?? 0 : bill.grandTotal;
  return roundMoney(due ?? 0);
}

/**
 * What the main button does for this bill: Send to kitchen while the kitchen lacks something,
 * else Pay; an empty bill has only "Add items". Null without a table: plain Sell and retail keep
 * their own buttons (C8).
 */
export function tableMainAction(
  onTable: boolean,
  bill: TableBill | null | undefined,
): TableMainAction | null {
  if (!onTable) return null;
  const lines = bill?.items ?? [];
  // Both counts are in base units, as the kitchen's is (see `unsentCancellationOnly`).
  const unsent = lines.map(
    (line) =>
      (line.baseQuantity ?? Math.trunc(line.quantity * (Number(line.unitFactor) || 1))) -
      (line.kotSentQuantity ?? 0),
  );
  const fresh = unsent.filter((n) => n > 0).length;
  if (fresh > 0) {
    const sentBefore = lines.some((line) => (line.kotSentQuantity ?? 0) > 0);
    return {
      kind: 'send',
      label: 'Send to kitchen',
      caption: sentBefore ? `Sends ${fresh} new item${fresh === 1 ? '' : 's'}` : null,
    };
  }
  if (unsent.some((n) => n < 0)) return { kind: 'send', label: 'Send cancellation', caption: null };
  if (!bill || !lines.some((line) => line.quantity > 0)) {
    return { kind: 'add', label: 'Add items', caption: null };
  }
  const amount = amountDue(bill);
  if (amount <= 0) return { kind: 'close', label: 'Close bill', caption: null };
  return { kind: 'pay', label: `Pay ${rupees(amount)}`, caption: null, amount };
}
