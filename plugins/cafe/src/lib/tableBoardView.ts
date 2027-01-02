import { DINE_IN_PATH, tableCheckoutHref } from '@inventory-platform/product';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';
import { orderTime } from './tableOrderView';

/**
 * Rides on the history entry of an order panel that a tap on the board opened, so closing the
 * panel steps back to the board's own entry instead of adding one (cafe-dine-in-ux E4).
 */
export const FROM_BOARD = { fromBoard: true } as const;

export function openedFromBoard(state: unknown): boolean {
  return (state as { fromBoard?: boolean } | null)?.fromBoard === true;
}

/** Bills Sell can still change; a bill of an older API without a status is one. */
const OPEN_BILL = new Set(['CREATED', 'PENDING']);

/** The guest's shared bill while it is open; null without one or once it is paid (G1). */
export function openBillOf(session: BoardSession): string | null {
  if (!session.purchaseId) return null;
  return !session.billStatus || OPEN_BILL.has(session.billStatus) ? session.purchaseId : null;
}

/** The board's own choices in the address (H4), kept while the order panel is open over it. */
const BOARD_PARAMS = ['show', 'phone', 'where'] as const;

/**
 * Where a tap on a table or a guest goes (cafe-dine-in-ux H1): the order panel on that guest,
 * named by their open bill or else by their session (`guest`). Without a guest: a new order at
 * the table (a free table, "+ New guest"). A bill whose payment was started opens its payment
 * page, as the panel itself would.
 */
export function guestTarget(
  table: Pick<BoardTable, 'id' | 'name'>,
  session: BoardSession | null,
  multiple: boolean,
  board?: URLSearchParams,
): { href: string; checkout: boolean } {
  const bill = session ? openBillOf(session) : null;
  if (session && bill && session.billStatus === 'PENDING') {
    return {
      href: tableCheckoutHref({ tableId: table.id, tableName: table.name, multiple }, bill),
      checkout: true,
    };
  }
  const params = new URLSearchParams();
  for (const name of BOARD_PARAMS) {
    const value = board?.get(name);
    if (value) params.set(name, value);
  }
  params.set('tableId', table.id);
  if (bill) params.set('purchaseId', bill);
  else if (session) params.set('guest', session.groupId);
  return { href: `${DINE_IN_PATH}?${params}`, checkout: false };
}

/**
 * The guest the order panel is on (H1, H3): named by `guest`, else by the bill in the address. A
 * table that takes one customer is on its guest without either. Null: a new guest's order.
 */
export function panelGuest(
  table: BoardTable,
  address: { purchaseId: string | null; guest: string | null },
  multiple: boolean,
): BoardSession | null {
  const { sessions } = table;
  if (address.guest) return sessions.find((s) => s.groupId === address.guest) ?? null;
  if (address.purchaseId) return sessions.find((s) => s.purchaseId === address.purchaseId) ?? null;
  return multiple ? null : sessions[0] ?? null;
}

/** What a Shop QR guest is called on the board: their token (cafe Shop QR). */
export function shopQrLabel(session: Pick<BoardSession, 'tokenNo'>): string {
  return session.tokenNo ? `Token ${session.tokenNo}` : 'No table';
}

/**
 * The Shop QR as the board draws one of its guests (cafe Shop QR): that guest alone, under their
 * token, so the card and the order panel read like a table of one.
 */
export function shopQrGuestTable(shopQr: BoardTable, session: BoardSession): BoardTable {
  return { ...shopQr, name: shopQrLabel(session), sessions: [session] };
}

/** The customer's name, or "Guest, opened 7:42 PM" for a session without one. */
export function guestName(session: { customerName: string | null; openedAt: string }): string {
  const name = session.customerName?.trim();
  if (name) return name;
  const time = orderTime(session.openedAt).toUpperCase();
  return time ? `Guest, opened ${time}` : 'Guest';
}

/** How long the session has been open: "Just now", "5 min", "1 h 05 min"; empty without a time (A5). */
export function openFor(openedAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(openedAt)) / 60_000));
  if (Number.isNaN(minutes)) return '';
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** When the session was opened: "4:41 pm" today, "29 Dec, 4:41 pm" before that. */
export function arrivedAt(openedAt: string, now: number): string {
  const day = (at: Date | number) =>
    new Date(at).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
    });
  const time = orderTime(openedAt);
  const opened = day(Date.parse(openedAt));
  return opened === day(now) ? time : `${opened}, ${time}`;
}

/** A card's colour (cafe-dine-in-ux A1, F1), most urgent first. */
export type TableState = 'attention' | 'toPay' | 'paid' | 'free';

/** Where the guest's food is (F1, F3). `sent` only with an older API, which cannot say served. */
export type FoodState =
  | 'waiting'
  | 'notFinished'
  | 'notSent'
  | 'inKitchen'
  | 'served'
  | 'sent'
  | 'none';
/** Where the guest's money is (F1). */
export type BillState = 'claim' | 'return' | 'unpaid' | 'paid' | 'none';
/** The guest's one main button (A3, F4); null when nothing is left to do. */
export type MainKind =
  | 'accept'
  | 'send'
  | 'checkPayment'
  | 'pay'
  | 'served'
  | 'return'
  | 'free'
  | 'closeBill';

export interface GuestStatus {
  food: FoodState;
  /** "Food: …" in words. */
  foodText: string;
  bill: BillState;
  /** "Bill: …" in words. */
  billText: string;
  /** The colour this guest gives the card. */
  state: Exclude<TableState, 'free'>;
  main: { kind: MainKind; label: string } | null;
  /** A second, smaller Served button beside Pay or Return while the food is in the kitchen (F4). */
  served: boolean;
  /** "Free table" in the ⋯ menu: the server allows it, but food is still in the kitchen (F5). */
  freeInMenu: boolean;
  /** "Not served yet" in the ⋯ menu: the last Served press can be taken back (F4). */
  undoServed: boolean;
}

/** The guest's phone orders still with the cashier, from the queue (READY, a paid claim, …). */
type Waiting = (Pick<TableOrder, 'status' | 'kotPending'> &
  Partial<Pick<TableOrder, 'paidClaimedAt'>>)[];

function foodOf(session: BoardSession): FoodState {
  if (session.waitingCount > 0) return 'waiting';
  if (session.stalledCount > 0) return 'notFinished';
  // Missing from an older API: no "Not sent", as before (A9).
  if ((session.unsentCount ?? 0) > 0) return 'notSent';
  const inKitchen = session.inKitchenCount ?? session.cookingCount ?? 0;
  if (inKitchen > 0) return 'inKitchen';
  const items = session.itemCount ?? 0;
  if (session.inKitchenCount === undefined)
    return items > 0 || session.purchaseId ? 'sent' : 'none';
  return items > 0 ? 'served' : 'none';
}

function foodText(food: FoodState, session: BoardSession): string {
  if (food === 'waiting' && session.waitingCount > 1) {
    return `Waiting for you · ${session.waitingCount} orders`;
  }
  if (food === 'notSent') {
    // Partly sent: the rest is with the kitchen or served already.
    const partly = (session.inKitchenCount ?? 0) > 0 || Boolean(session.servedAt);
    const unsent = session.unsentCount ?? 0;
    if (partly) return `${unsent} new ${unsent === 1 ? 'item' : 'items'} not sent`;
  }
  return FOOD_TEXT[food];
}

const FOOD_TEXT: Record<FoodState, string> = {
  waiting: 'Waiting for you',
  notFinished: 'Sending did not finish',
  notSent: 'Not sent',
  inKitchen: 'In kitchen',
  served: 'Served',
  sent: 'Sent to kitchen',
  none: 'Nothing ordered yet',
};

/** "₹860" for whole rupees, "₹195.50" otherwise: the pay sheet's way (Part B). */
function payAmountText(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `₹${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)}`;
}

function billOf(session: BoardSession, waiting: Waiting): BillState {
  if (waiting.some((o) => o.status === 'CUSTOMER_SAYS_PAID')) return 'claim';
  // Paid at the counter while the food is still out (G1): the bill is done, the table is not.
  if (session.billStatus === 'COMPLETED') return 'paid';
  if ((session.amountToReturn ?? 0) > 0) return 'return';
  if (session.amountDue > 0) return 'unpaid';
  return session.amountPaid > 0 ? 'paid' : 'none';
}

/** How a payment was made, in the cashier's words; an unknown mode is shown as it came. */
const MODE_WORDS: Record<string, string> = {
  CASH: 'Cash',
  ONLINE: 'Online',
  UPI: 'UPI',
  CARD: 'Card',
  CREDIT: 'Credit',
  BANK: 'Bank transfer',
  SPLIT: 'Split',
};

export function paymentModeText(mode: string | null | undefined): string {
  if (!mode) return '';
  return MODE_WORDS[mode.toUpperCase()] ?? mode;
}

/**
 * The Bill line says how and when (cafe-dine-in-ux G5): "Guest says paid at 10:30 am, check
 * it", "Paid ✓ ₹350 · UPI · 10:30 am". An older API without those fields keeps the short words.
 */
function billText(bill: BillState, session: BoardSession, waiting: Waiting): string {
  if (bill === 'claim') {
    const claimedAt =
      session.paidClaimedAt ??
      waiting.find((o) => o.status === 'CUSTOMER_SAYS_PAID' && o.paidClaimedAt)?.paidClaimedAt;
    const at = claimedAt ? orderTime(claimedAt) : '';
    return at ? `Guest says paid at ${at}, check it` : 'Guest says paid, check it';
  }
  if (bill === 'return') return `Return ${payAmountText(session.amountToReturn ?? 0)} to guest`;
  if (bill === 'unpaid') return `${payAmountText(session.amountDue)} unpaid`;
  if (bill !== 'paid') return 'Nothing to pay yet';
  const amount = session.lastPaymentAmount ?? (session.amountPaid > 0 ? session.amountPaid : null);
  const how = [
    amount ? payAmountText(amount) : '',
    paymentModeText(session.lastPaymentMode),
    session.lastPaymentAt ? orderTime(session.lastPaymentAt) : '',
  ].filter(Boolean);
  return how.length ? `Paid ✓ ${how.join(' · ')}` : 'Paid ✓';
}

/**
 * The guest paid and keeps the table until the food is marked served (G1): the server says so,
 * an older one (no `paidNotServed`) frees the table on pay.
 */
export function isPaidNotServed(session: BoardSession): boolean {
  return session.paidNotServed === true;
}

/**
 * The main button in F4's order. A waiting phone order is accepted and sent, unless the guest
 * says they paid (checked first) or a pay-first order is not paid yet (paid first). Food in the
 * kitchen: Pay while money is due (Served beside it); paid, Served is the main button.
 */
function mainOf(
  session: BoardSession,
  food: FoodState,
  bill: BillState,
  waiting: Waiting,
  payFirst: boolean,
): GuestStatus['main'] {
  const due = payAmountText(session.amountDue);
  if (food === 'waiting') {
    // Until the queue has loaded, the button reads Accept & send; the press opens the panel then.
    if (!waiting.length || waiting.some((o) => o.status === 'READY' || o.kotPending)) {
      return { kind: 'accept', label: 'Accept & KOT' };
    }
    if (bill === 'claim') return { kind: 'checkPayment', label: 'Check payment' };
    return session.amountDue > 0
      ? { kind: 'pay', label: `Pay ${due}` }
      : { kind: 'checkPayment', label: 'Check payment' };
  }
  if (bill === 'claim') return { kind: 'checkPayment', label: 'Check payment' };
  // Pay first (QR ordering "Before cooking"): money is taken, then the pay sheet sends the items.
  if (payFirst && food === 'notSent' && bill === 'unpaid' && session.amountDue > 0) {
    return { kind: 'pay', label: `Pay ${due}` };
  }
  if (food === 'notFinished' || food === 'notSent') return { kind: 'send', label: 'KOT' };
  if (bill === 'unpaid') return { kind: 'pay', label: `Pay ${due}` };
  if (bill === 'return') {
    return { kind: 'return', label: `Return ${payAmountText(session.amountToReturn ?? 0)}` };
  }
  // Paid. Food still with the kitchen is served first; then the table frees by the server's rule.
  if (food === 'inKitchen' && session.inKitchenCount !== undefined) {
    return { kind: 'served', label: 'Served' };
  }
  if (session.paidOnly) return { kind: 'free', label: 'Free table' };
  // A bill the guest paid in full from the table is closed on the payment page.
  if (session.purchaseId && bill === 'paid') return { kind: 'closeBill', label: 'Close bill' };
  return null;
}

/**
 * One guest's Food and Bill lines, colour and buttons (cafe-dine-in-ux F1, F3–F5). `waiting` is
 * the guest's phone orders still with the cashier, from the queue. An older API (no
 * `inKitchenCount`) gets no Served step: "Sent to kitchen", and Free table as before.
 */
export function guestStatus(
  session: BoardSession,
  waiting: Waiting = [],
  payFirst = false,
): GuestStatus {
  const food = foodOf(session);
  const bill = billOf(session, waiting);
  const main = mainOf(session, food, bill, waiting, payFirst);
  const attention =
    food === 'waiting' || food === 'notFinished' || food === 'notSent' || bill === 'claim';
  const state = attention ? 'attention' : bill === 'unpaid' || bill === 'return' ? 'toPay' : 'paid';
  const canServe = session.inKitchenCount !== undefined && food === 'inKitchen';
  return {
    food,
    foodText: foodText(food, session),
    bill,
    billText: billText(bill, session, waiting),
    state,
    main,
    served: canServe && main !== null && (main.kind === 'pay' || main.kind === 'return'),
    freeInMenu: session.paidOnly && main?.kind !== 'free',
    undoServed: food === 'served' && Boolean(session.servedAt),
  };
}

const URGENCY: TableState[] = ['attention', 'toPay', 'paid', 'free'];

/** The table's colour: its most urgent guest's; free without guests (A1, F1). */
export function tableState(
  table: BoardTable,
  waitingOf?: (s: BoardSession) => Waiting,
): TableState {
  return table.sessions
    .map((s) => guestStatus(s, waitingOf?.(s) ?? []).state)
    .reduce<TableState>(
      (worst, next) => (URGENCY.indexOf(next) < URGENCY.indexOf(worst) ? next : worst),
      'free',
    );
}

/** The colour in words, for screen readers: a card never tells it by colour alone (A10). */
export const STATE_WORDS: Record<TableState, string> = {
  attention: 'needs you',
  toPay: 'only payment left',
  paid: 'paid',
  free: 'free',
};

/** The guest's phone orders still with the cashier: not sent, or sent with the bill unfinished. */
export function waitingOrders(orders: TableOrder[], groupId: string): TableOrder[] {
  return orders.filter(
    (o) =>
      o.groupId === groupId && o.status !== 'REJECTED' && (o.status !== 'SENT' || o.kotPending),
  );
}

/** A guest who ordered from their phone (F2): the board's count, else the order lists. */
export function isPhoneGuest(
  session: BoardSession,
  orders: Pick<TableOrder, 'groupId'>[],
): boolean {
  if ((session.phoneOrderCount ?? 0) > 0) return true;
  return orders.some((o) => o.groupId === session.groupId);
}

/**
 * The words of the card's item control, beside the time: "5 items"; "View items" when an older
 * API sends no count, or nothing is counted yet (A5, A9, Part A follow-up). The count is by
 * quantity, as the order panel's (F8).
 */
export function itemsLabel(session: BoardSession): string {
  const items = session.itemCount ?? 0;
  return items > 0 ? `${items} ${items === 1 ? 'item' : 'items'}` : 'View items';
}

/**
 * The board's filters (cafe-dine-in-ux H4). A guest who needs the cashier is under Needs you only:
 * that is the next step, and the rest would be noise. Any other guest is under every filter their
 * Food and Bill lines match, so a table whose food is out and whose bill is unpaid (T1, T6) is
 * under both In kitchen and To pay: a cashier looking for money to collect must not miss it
 * because the kitchen has not finished. A table is under every filter one of its guests is.
 */
export type BoardFilter = 'all' | 'needs' | 'kitchen' | 'pay' | 'paid' | 'free';

export const BOARD_FILTERS: { value: BoardFilter; label: string; empty: string }[] = [
  { value: 'all', label: 'All', empty: 'No tables here' },
  { value: 'needs', label: 'Needs you', empty: 'No tables need you' },
  { value: 'kitchen', label: 'In kitchen', empty: 'No food in the kitchen' },
  { value: 'pay', label: 'To pay', empty: 'Nothing to collect' },
  { value: 'paid', label: 'Paid', empty: 'No paid tables' },
  { value: 'free', label: 'Free', empty: 'No table is free' },
];

/** Which part of the board is shown (cafe Shop QR): both, the Shop QR guests, or the tables. */
export type BoardSection = 'all' | 'noTable' | 'tables';

/** A section named in the address (`?where=`); anything else is both. */
export function readBoardSection(value: string | null): BoardSection {
  return value === 'noTable' || value === 'tables' ? value : 'all';
}

/** A filter named in the address (`?show=`); anything else is All. */
export function readBoardFilter(value: string | null): BoardFilter {
  return BOARD_FILTERS.some((f) => f.value === value) ? (value as BoardFilter) : 'all';
}

/** The filters one guest is under, from the same state the card shows (F1, F3, G1). */
export function guestFilters(status: GuestStatus): BoardFilter[] {
  if (status.state === 'attention') return ['needs'];
  const out: BoardFilter[] = [];
  if (status.food === 'inKitchen' || status.food === 'sent') out.push('kitchen');
  if (status.bill === 'unpaid' || status.bill === 'return') out.push('pay');
  if (status.bill === 'paid') out.push('paid');
  return out;
}

/** The filters a table is under: All, and every one of its guests' (or Free). */
export function tableFilters(
  table: BoardTable,
  waitingOf?: (s: BoardSession) => Waiting,
): Set<BoardFilter> {
  if (!table.sessions.length) return new Set<BoardFilter>(['all', 'free']);
  return new Set<BoardFilter>([
    'all',
    ...table.sessions.flatMap((s) => guestFilters(guestStatus(s, waitingOf?.(s) ?? []))),
  ]);
}

/**
 * The tables a filter shows and the count beside every filter (H4). With `phoneOnly` both look
 * only at tables where a guest ordered from their phone.
 */
export function boardView(
  tables: BoardTable[],
  options: {
    filter: BoardFilter;
    phoneOnly: boolean;
    isPhone: (s: BoardSession) => boolean;
    waitingOf?: (s: BoardSession) => Waiting;
  },
): { shown: BoardTable[]; counts: Record<BoardFilter, number> } {
  const counts: Record<BoardFilter, number> = {
    all: 0,
    needs: 0,
    kitchen: 0,
    pay: 0,
    paid: 0,
    free: 0,
  };
  const shown: BoardTable[] = [];
  for (const table of tables) {
    if (options.phoneOnly && !table.sessions.some(options.isPhone)) continue;
    const under = tableFilters(table, options.waitingOf);
    under.forEach((f) => (counts[f] += 1));
    if (under.has(options.filter)) shown.push(table);
  }
  return { shown, counts };
}

/** The guest the table's own tap opens: the one who needs the cashier most, else the first. */
export function urgentGuest(
  table: BoardTable,
  waitingOf?: (s: BoardSession) => Waiting,
): BoardSession | null {
  let best: BoardSession | null = null;
  let rank = URGENCY.length;
  for (const s of table.sessions) {
    const next = URGENCY.indexOf(guestStatus(s, waitingOf?.(s) ?? []).state);
    if (next < rank) {
      best = s;
      rank = next;
    }
  }
  return best;
}

/**
 * The word on a guest's tab in the order panel (H3): where the food is, or once it is served,
 * where the money is ("Waiting for you", "In kitchen", "To pay", "Paid").
 */
export function guestTabWord(status: GuestStatus): string {
  if (status.food !== 'served' && status.food !== 'none') return status.foodText;
  if (status.bill === 'claim') return 'Says paid';
  if (status.bill === 'unpaid' || status.bill === 'return') return 'To pay';
  if (status.bill === 'paid') return 'Paid';
  return status.foodText;
}

/** The board's header numbers (A8): tables taken and free, and the money still to collect. */
export function boardTotals(tables: BoardTable[]): {
  taken: number;
  free: number;
  toCollect: number;
} {
  const taken = tables.filter((t) => t.sessions.length > 0).length;
  const toCollect = tables
    .flatMap((t) => t.sessions)
    .reduce((sum, s) => sum + Math.max(0, s.amountDue), 0);
  return { taken, free: tables.length - taken, toCollect: Math.round(toCollect * 100) / 100 };
}

/** "₹4,338 to collect"; whole rupees drop the paise. Empty when nothing is due. */
export function toCollectText(amount: number): string {
  if (!(amount > 0)) return '';
  const text = amount.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `₹${text} to collect`;
}
