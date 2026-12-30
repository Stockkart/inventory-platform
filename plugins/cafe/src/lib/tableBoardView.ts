import { tableCheckoutHref, tableSellHref } from '@inventory-platform/product';
import type { BoardSession, BoardTable } from '../types/tables';
import { orderTime, rupees } from './tableOrderView';

export type TileTarget = { kind: 'sell' | 'checkout'; href: string } | { kind: 'panel' };

function contextOf(table: BoardTable, multiple: boolean) {
  return { tableId: table.id, tableName: table.name, multiple };
}

/** Sell for a new bill at the table. */
export function newBillHref(table: BoardTable, multiple: boolean): string {
  return tableSellHref(contextOf(table, multiple));
}

/** The session's bill: Sell, or its checkout once payment was started. Null without a bill. */
export function billTarget(
  table: BoardTable,
  session: BoardSession,
  multiple: boolean,
): Exclude<TileTarget, { kind: 'panel' }> | null {
  if (!session.purchaseId) return null;
  const context = contextOf(table, multiple);
  return session.billStatus === 'PENDING'
    ? { kind: 'checkout', href: tableCheckoutHref(context, session.purchaseId) }
    : { kind: 'sell', href: tableSellHref(context, session.purchaseId) };
}

function needsAttention(session: BoardSession): boolean {
  return session.waitingCount > 0 || session.stalledCount > 0;
}

/** What a tap on the tile opens. */
export function tileTarget(table: BoardTable, multiple: boolean): TileTarget {
  const [session, ...others] = table.sessions;
  if (!session) return { kind: 'sell', href: newBillHref(table, multiple) };
  if (others.length || needsAttention(session) || session.paidOnly) return { kind: 'panel' };
  return billTarget(table, session, multiple) ?? { kind: 'panel' };
}

/** The customer's name, or "Guest, opened 7:42 PM" for a session without one. */
export function guestName(session: { customerName: string | null; openedAt: string }): string {
  const name = session.customerName?.trim();
  if (name) return name;
  const time = orderTime(session.openedAt).toUpperCase();
  return time ? `Guest, opened ${time}` : 'Guest';
}

/** The amount due, what goes back, or Paid. Empty when nothing is due but an order still waits: that is not paid. */
export function moneyText(session: BoardSession): string {
  if (session.amountDue > 0) return rupees(session.amountDue);
  if (session.amountToReturn) return `Return ${rupees(session.amountToReturn)}`;
  return needsAttention(session) ? '' : 'Paid';
}

/** Orders waiting for the cashier, in words; empty when there are none. */
export function attentionText({ waitingCount, stalledCount }: BoardSession): string {
  return [
    waitingCount > 0 ? `${waitingCount} new ${waitingCount === 1 ? 'order' : 'orders'}` : '',
    stalledCount > 0 ? `${stalledCount} not finished` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** How long the session has been open, e.g. "14 min"; empty without an open time. */
export function openFor(openedAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(openedAt)) / 60_000));
  if (Number.isNaN(minutes)) return '';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day' : `${days} days`;
}
