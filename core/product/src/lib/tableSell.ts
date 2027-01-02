import type { ReactNode } from 'react';
import type { DotsMenuItem } from '@inventory-platform/ui-kit';

/** The cafe table a Sell or checkout screen works for. It rides in the address, so it survives a reload. */
export interface TableContext {
  tableId: string;
  tableName: string;
  /** The shop allows several customers at one table, so another bill may be started there. */
  multiple: boolean;
  /**
   * The shop takes payment before cooking (QR ordering "Before cooking"): the table's main button
   * pays, and paying sends the new items to the kitchen first.
   */
  payFirst?: boolean;
  /** The shop takes payment any time: Pay sits beside KOT, and paying sends the new items first. */
  payAny?: boolean;
}

export function readTableContext(params: URLSearchParams): TableContext | null {
  const tableId = params.get('tableId');
  if (!tableId) return null;
  return {
    tableId,
    tableName: params.get('table') || 'Table',
    multiple: params.get('multi') === '1',
  };
}

/** A page for the table, with the table riding in the address (`tableId`, `table`, `multi`). */
export function tablePageHref(path: string, table: TableContext, purchaseId?: string): string {
  const params = new URLSearchParams({ tableId: table.tableId, table: table.tableName });
  if (table.multiple) params.set('multi', '1');
  if (purchaseId) params.set('purchaseId', purchaseId);
  return `${path}?${params}`;
}

/** The Dine In grid, where every table bill starts and ends. */
export const DINE_IN_PATH = '/dashboard/cafe-orders';

/**
 * The table's order: on that bill, or on a new one that the first item creates. It opens as a
 * panel over the Dine In grid, which knows the table's name itself, so the address carries the
 * ids only (cafe-dine-in-ux E4).
 */
export function tableSellHref(table: Pick<TableContext, 'tableId'>, purchaseId?: string): string {
  const params = new URLSearchParams({ tableId: table.tableId });
  if (purchaseId) params.set('purchaseId', purchaseId);
  return `${DINE_IN_PATH}?${params}`;
}

export function tableCheckoutHref(table: TableContext, purchaseId: string): string {
  return tablePageHref('/dashboard/checkout', table, purchaseId);
}

/**
 * What the screen around Sell-on-a-table does for it. As a page it moves between addresses; as
 * the order panel on Dine In it stays on the board (cafe-dine-in-ux E1).
 */
export interface TableSellHost {
  /** The bill named when the screen opened; without one the first item opens the bill. */
  purchaseId: string | null;
  /** The bill got its id: keep it in the address, so a reload finds it. */
  onBillOpened: (purchaseId: string) => void;
  /** The cashier is done with the table for now: back, sent, paid or cancelled. */
  onLeave: () => void;
  /** Another bill at the same table, on a fresh screen. */
  onNewBill: () => void;
  /** The screen is a panel over the board, not a page of its own. */
  panel: boolean;
  /** Panel only: the screen is gone and every save it had started has landed. */
  onSettled?: () => void;
  /** Panel only: where the guest's food is, with its Served button, under "Current order" (F-R4). */
  orderStatus?: ReactNode;
  /**
   * Panel only: the board's own block at the top of the order side, above the customer and the
   * bill (cafe-dine-in-ux H2: the guest's phone orders and their actions).
   */
  orderTop?: ReactNode;
  /**
   * Panel only: a row under the table's header (H3: one tab per guest, "+ New guest"). When set,
   * the screen leaves "New bill" out of its More menu: the row offers it.
   */
  guestTabs?: ReactNode;
  /** Panel only: more lines for the header's More menu, after the screen's own (H3). */
  moreItems?: DotsMenuItem[];
  /** Panel only: beside the table's name in the header (cafe-dine-in-ux I5: the guest's captain). */
  headerExtra?: ReactNode;
  /**
   * Panel only: dishes cannot be added here now, and why ("Accept Meera's phone order first…").
   * The menu stays on screen; the reason is shown where the order's lines would be.
   */
  addsLocked?: string;
  /** Panel only: on a narrow screen open on the order, not the menu (a guest with something to decide). */
  startOnOrder?: boolean;
}

/** What Dine In may do once the saves have been waited for. */
export function canLeaveTable(
  flushed: boolean,
  hasCustomer: boolean,
  hasBill: boolean,
): 'leave' | 'stay' | 'confirm' {
  if (!flushed) return 'stay';
  return hasCustomer && !hasBill ? 'confirm' : 'leave';
}

/** The customer fields of a bill, named as the cart API names them. */
export interface BillCustomer {
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  customerGstin: string;
  customerDlNo: string;
  customerPan: string;
  customerPartyType: string;
}

const DETAILS = [
  'customerName',
  'customerPhone',
  'customerEmail',
  'customerAddress',
  'customerGstin',
  'customerDlNo',
  'customerPan',
] as const;

/** An id alone is not a customer: a guest bill carries the shop's General Customer. */
export function hasCustomerDetails(customer: BillCustomer): boolean {
  return DETAILS.some((field) => customer[field].trim() !== '');
}

export function sameCustomer(a: BillCustomer, b: BillCustomer): boolean {
  if (DETAILS.some((field) => a[field].trim() !== b[field].trim())) return false;
  return !hasCustomerDetails(a) || a.customerId.trim() === b.customerId.trim();
}

/** Two people whatever their names say: an id or a phone that both have differs. */
export function isAnotherCustomer(a: BillCustomer, b: BillCustomer): boolean {
  const differs = (x: string, y: string) => x !== '' && y !== '' && x !== y;
  const phone = (c: BillCustomer) => c.customerPhone.replace(/\D/g, '').slice(-10);
  return differs(a.customerId.trim(), b.customerId.trim()) || differs(phone(a), phone(b));
}

/** The customer as a cart request sends it: filled-in fields only. */
export function customerRequest(customer: BillCustomer): Partial<BillCustomer> {
  return Object.fromEntries(
    Object.entries(customer)
      .map(([field, value]) => [field, value.trim()])
      .filter(([, value]) => value !== ''),
  );
}

/**
 * Reading a bill failed because it is settled, cancelled or gone, not because of the connection.
 * The API answers a settled one with a 500 that only its message tells apart.
 */
export function isBillClosedError(error: unknown): boolean {
  const { status, message } = (error ?? {}) as { status?: number; message?: string };
  return status === 404 || /quotation is not open/i.test(message ?? '');
}

/** Sale history narrowed to one invoice: pass both to `navigate`. */
export function invoiceHistory(invoiceNo: string) {
  return { to: '/dashboard/history', state: { historyTab: 'saleHistory', invoiceNo } };
}
