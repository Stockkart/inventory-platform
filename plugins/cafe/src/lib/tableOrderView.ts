import type {
  PaymentMode,
  TableOrder,
  TableOrderHoldState,
  TableOrderLine,
  TableOrderStatus,
} from '../types/tableOrders';

/** The line's extras as one line of text ("Thin crust, Paneer"); empty when it has none. */
export function extrasText(line: Pick<TableOrderLine, 'extras'>): string {
  return (line.extras ?? []).map((extra) => extra.name).join(', ');
}

/** The dish name with its extras, so two lines of one dish read apart. */
export function lineLabel(line: Pick<TableOrderLine, 'name' | 'extras'>): string {
  const extras = extrasText(line);
  return extras ? `${line.name} (${extras})` : line.name;
}

/** Display only: every amount is computed by the server. */
export function rupees(amount: number): string {
  return `₹${amount.toFixed(2)}`;
}

export const STATUS_LABEL: Record<TableOrderStatus, string> = {
  AWAITING_PAYMENT: 'Waiting for payment',
  CUSTOMER_SAYS_PAID: 'Guest says paid',
  READY: 'Ready for kitchen',
  SENT: 'Sent to kitchen',
  REJECTED: 'Rejected',
};

/** 'none' has no label: dishes without counted stock hold nothing, which is normal. */
export const HOLD_LABEL: Partial<Record<TableOrderHoldState, string>> = {
  live: 'Stock held',
  expired: 'Stock hold ended',
};

export const MODE_LABEL: Record<PaymentMode, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  BANK: 'Bank transfer',
};

/** How an order was paid, e.g. "Cash ₹200.00 · UPI ₹260.00"; empty when nothing is paid. */
export function paidBreakdownText(order: Pick<TableOrder, 'paidBreakdown'>): string {
  return (order.paidBreakdown ?? [])
    .map((part) => `${MODE_LABEL[part.mode] ?? part.mode} ${rupees(part.amount)}`)
    .join(' · ');
}

/** Money to give back: the order owes the guest, or it is rejected or sold out with money held. */
export function owesMoneyBack(
  order: Pick<TableOrder, 'balance' | 'paid' | 'status' | 'soldOut'>,
): boolean {
  return order.balance < 0 || (order.paid > 0 && (order.status === 'REJECTED' || order.soldOut));
}

/** The line the cashier acts on: collect more, hand back, or settled. */
export function balanceText(order: Pick<TableOrder, 'balance'>): string {
  if (order.balance > 0) return `Collect ${rupees(order.balance)}`;
  if (order.balance < 0) return `Return ${rupees(-order.balance)}`;
  return 'Settled';
}

/** Orders by table, tables in the order they first appear (oldest order first, as the API sends). */
export function groupByTable(orders: TableOrder[]): { tableName: string; orders: TableOrder[] }[] {
  const out = new Map<string, { tableName: string; orders: TableOrder[] }>();
  for (const order of orders) {
    const entry = out.get(order.tableId) ?? { tableName: order.tableName, orders: [] };
    entry.orders.push(order);
    out.set(order.tableId, entry);
  }
  return [...out.values()];
}

/**
 * The orders waiting on the cashier, by id. A new-order sound listens for an id it has not seen,
 * not for a bigger count: ending a session rejects its orders in the same poll that brings a
 * guest's fresh one, and the count then stays flat or falls.
 */
export function waitingIds(orders: TableOrder[]): string[] {
  return orders.filter((o) => o.status !== 'REJECTED' && o.status !== 'SENT').map((o) => o.id);
}

/** Order time as the cafe sees it (IST clock), e.g. "7:21 pm"; empty when the server sent none. */
export function orderTime(iso: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  });
}
