import { describe, expect, it } from 'vitest';
import {
  FROM_BOARD,
  arrivedAt,
  boardView,
  guestFilters,
  guestTabWord,
  guestTarget,
  isPaidNotServed,
  openBillOf,
  panelGuest,
  readBoardFilter,
  urgentGuest,
  paymentModeText,
  boardTotals,
  guestName,
  guestStatus,
  isPhoneGuest,
  itemsLabel,
  openFor,
  openedFromBoard,
  tableState,
  toCollectText,
} from './tableBoardView';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';

const session = (over: Partial<BoardSession> = {}): BoardSession => ({
  groupId: 'g1',
  purchaseId: 'p1',
  billStatus: 'CREATED',
  customerName: 'Rahul',
  openedAt: '2026-12-29T14:12:00Z',
  amountDue: 924,
  amountPaid: 0,
  waitingCount: 0,
  stalledCount: 0,
  paidOnly: false,
  ...over,
});
const table = (...sessions: BoardSession[]): BoardTable => ({
  id: 't1',
  name: 'T1',
  active: true,
  sessions,
});

describe('where a tap goes (cafe-dine-in-ux H1)', () => {
  const panel = '/dashboard/cafe-orders?tableId=t1';

  it('a free table opens the order panel on a new order', () => {
    expect(guestTarget(table(), null, true)).toEqual({ href: panel, checkout: false });
  });

  it('knows an order panel that a tap on the board opened', () => {
    expect(openedFromBoard(FROM_BOARD)).toBe(true);
    expect(openedFromBoard({ ...FROM_BOARD, sellVisit: 'x' })).toBe(true);
    expect(openedFromBoard(null)).toBe(false);
    expect(openedFromBoard({ purchaseId: 'p1' })).toBe(false);
  });

  it('a guest with an open bill opens the panel on that bill', () => {
    expect(guestTarget(table(session()), session(), false).href).toBe(`${panel}&purchaseId=p1`);
  });

  it.each([
    [
      'a phone order waiting, no bill',
      session({ purchaseId: null, billStatus: null, waitingCount: 1 }),
    ],
    ['a prepaid phone order', session({ purchaseId: null, billStatus: null, paidOnly: true })],
    ['a paid bill whose food is out', session({ billStatus: 'COMPLETED', paidNotServed: true })],
  ])('%s opens the panel on the guest', (_name, guest) => {
    expect(openBillOf(guest)).toBeNull();
    expect(guestTarget(table(guest), guest, true).href).toBe(`${panel}&guest=g1`);
  });

  it('a bill whose payment was started opens its checkout', () => {
    const pending = session({ billStatus: 'PENDING' });
    expect(guestTarget(table(pending), pending, false)).toEqual({
      href: '/dashboard/checkout?tableId=t1&table=T1&purchaseId=p1',
      checkout: true,
    });
  });

  it("keeps the board's filters in the panel's address", () => {
    const board = new URLSearchParams('show=needs&phone=1&tableId=old');
    expect(guestTarget(table(session()), session(), false, board).href).toBe(
      '/dashboard/cafe-orders?show=needs&phone=1&tableId=t1&purchaseId=p1',
    );
  });

  it('finds the guest the address names, by session or by bill', () => {
    const a = session();
    const b = session({ groupId: 'g2', purchaseId: null, billStatus: null, waitingCount: 1 });
    const t = table(a, b);
    expect(panelGuest(t, { purchaseId: null, guest: 'g2' }, true)).toBe(b);
    expect(panelGuest(t, { purchaseId: 'p1', guest: null }, true)).toBe(a);
    // A new guest's order: nobody yet.
    expect(panelGuest(t, { purchaseId: null, guest: null }, true)).toBeNull();
    expect(panelGuest(t, { purchaseId: 'new', guest: null }, true)).toBeNull();
    // One customer per table: the table's guest.
    expect(panelGuest(table(b), { purchaseId: null, guest: null }, false)).toBe(b);
  });

  it("the table's own tap opens the guest who needs the cashier most", () => {
    const paying = session();
    const waiting = session({ groupId: 'g2', waitingCount: 1 });
    expect(urgentGuest(table(paying, waiting))).toBe(waiting);
    expect(urgentGuest(table())).toBeNull();
  });
});

describe('board filters (cafe-dine-in-ux H4)', () => {
  const kitchenUnpaid = session({ inKitchenCount: 2, itemCount: 3 });
  const servedUnpaid = session({ groupId: 'g2', inKitchenCount: 0, itemCount: 3, servedAt: 'x' });
  const waiting = session({ groupId: 'g3', waitingCount: 1, purchaseId: null, billStatus: null });
  const paidCooking = session({
    groupId: 'g4',
    billStatus: 'COMPLETED',
    paidNotServed: true,
    amountDue: 0,
    amountPaid: 300,
    inKitchenCount: 1,
    itemCount: 1,
  });
  const named = (id: string, ...sessions: BoardSession[]): BoardTable => ({
    ...table(...sessions),
    id,
    name: id.toUpperCase(),
  });

  it('a guest who needs the cashier is under Needs you only', () => {
    expect(guestFilters(guestStatus(waiting))).toEqual(['needs']);
  });

  it('food out and money due: under In kitchen and To pay', () => {
    expect(guestFilters(guestStatus(kitchenUnpaid))).toEqual(['kitchen', 'pay']);
    expect(guestFilters(guestStatus(servedUnpaid))).toEqual(['pay']);
    expect(guestFilters(guestStatus(paidCooking))).toEqual(['kitchen', 'paid']);
  });

  it('counts every filter, a table under each of its guests', () => {
    const tables = [
      named('t1', kitchenUnpaid),
      named('t2', servedUnpaid),
      named('t8', waiting, paidCooking),
      named('t10'),
    ];
    const view = boardView(tables, { filter: 'kitchen', phoneOnly: false, isPhone: () => false });
    expect(view.counts).toEqual({ all: 4, needs: 1, kitchen: 2, pay: 2, paid: 1, free: 1 });
    expect(view.shown.map((t) => t.id)).toEqual(['t1', 't8']);
  });

  it('Phone only narrows the tables and the counts to phone guests', () => {
    const tables = [named('t1', kitchenUnpaid), named('t5', waiting), named('t10')];
    const view = boardView(tables, {
      filter: 'all',
      phoneOnly: true,
      isPhone: (s) => s.groupId === 'g3',
    });
    expect(view.shown.map((t) => t.id)).toEqual(['t5']);
    expect(view.counts).toEqual({ all: 1, needs: 1, kitchen: 0, pay: 0, paid: 0, free: 0 });
  });

  it('reads the filter from the address, anything unknown as All', () => {
    expect(readBoardFilter('pay')).toBe('pay');
    expect(readBoardFilter('nonsense')).toBe('all');
    expect(readBoardFilter(null)).toBe('all');
  });

  it("a guest's tab says where the food is, then where the money is", () => {
    expect(guestTabWord(guestStatus(waiting))).toBe('Waiting for you');
    expect(guestTabWord(guestStatus(kitchenUnpaid))).toBe('In kitchen');
    expect(guestTabWord(guestStatus(servedUnpaid))).toBe('To pay');
  });
});

describe('what a session says', () => {
  it('names a guest without a name by the time they came', () => {
    expect(guestName(session())).toBe('Rahul');
    for (const customerName of [null, '', '  ']) {
      expect(guestName(session({ customerName })).replace(/\s/g, ' ')).toBe(
        'Guest, opened 7:42 PM',
      );
    }
  });

  it.each([
    [-5, 'Just now'],
    [0, 'Just now'],
    [5, '5 min'],
    [59, '59 min'],
    [65, '1 h 05 min'],
    [50 * 60, '50 h 00 min'],
  ])('%i minutes open reads %s', (minutes, text) => {
    const openedAt = '2026-12-29T14:12:00Z';
    expect(openFor(openedAt, Date.parse(openedAt) + minutes * 60_000)).toBe(text);
  });

  it('reads nothing for a session with no open time', () => {
    expect(openFor('', Date.now())).toBe('');
  });
});

describe('arrivedAt', () => {
  const now = Date.parse('2026-12-30T12:00:00Z');
  it('gives the time for today and adds the day for an older session', () => {
    expect(arrivedAt('2026-12-30T11:11:00Z', now)).toMatch(/^4:41\s?pm$/i);
    expect(arrivedAt('2026-12-29T11:11:00Z', now)).toMatch(/^29 Dec, 4:41\s?pm$/i);
  });
});

/** The local test shop's seeded board, as the API sends it (cafe-dine-in-ux A-R2, F-R2). */
describe('Food, Bill and buttons of every seeded case', () => {
  const noBill = { purchaseId: null, billStatus: null };
  const order = (status: TableOrder['status'], over: Partial<TableOrder> = {}) =>
    ({ id: 'o1', groupId: 'g1', status, kotPending: false, balance: 0, ...over } as TableOrder);
  const counts = { unsentCount: 0, cookingCount: 0, inKitchenCount: 0, phoneOrderCount: 0 };
  const seeded = {
    // T1: counter bill, everything sent, not served.
    inKitchen: session({ ...counts, amountDue: 860, itemCount: 8, inKitchenCount: 1 }),
    // T2: counter bill, sent and served.
    served: session({ ...counts, amountDue: 360, itemCount: 6, servedAt: '2026-12-31T10:00:00Z' }),
    // T3: counter bill, nothing sent.
    notSent: session({ ...counts, amountDue: 579, itemCount: 4, unsentCount: 3 }),
    // T4: three sent and one new.
    partlySent: session({
      ...counts,
      amountDue: 730,
      itemCount: 5,
      unsentCount: 1,
      inKitchenCount: 1,
    }),
    // T5: phone order waiting, no bill.
    waiting: session({
      ...counts,
      ...noBill,
      amountDue: 560,
      waitingCount: 1,
      itemCount: 5,
      phoneOrderCount: 1,
    }),
    // T6: phone order in the kitchen.
    cooking: session({
      ...counts,
      amountDue: 400,
      itemCount: 4,
      cookingCount: 1,
      inKitchenCount: 1,
      phoneOrderCount: 1,
    }),
    // T7: phone order delivered, unpaid.
    delivered: session({ ...counts, amountDue: 440, itemCount: 3, phoneOrderCount: 1 }),
    // T9, first guest: says they paid, not confirmed.
    claim: session({
      ...counts,
      ...noBill,
      amountDue: 709,
      waitingCount: 1,
      itemCount: 3,
      phoneOrderCount: 1,
    }),
    // T9, second guest: prepaid and cooking.
    paidCooking: session({
      ...counts,
      ...noBill,
      groupId: 'g2',
      amountDue: 0,
      amountPaid: 350,
      paidOnly: true,
      itemCount: 2,
      cookingCount: 1,
      inKitchenCount: 1,
      phoneOrderCount: 1,
    }),
  };

  it.each([
    [
      'T1 counter, in kitchen',
      seeded.inKitchen,
      'In kitchen',
      '₹860 unpaid',
      'toPay',
      'Pay ₹860',
      true,
    ],
    ['T2 counter, served', seeded.served, 'Served', '₹360 unpaid', 'toPay', 'Pay ₹360', false],
    ['T3 counter, not sent', seeded.notSent, 'Not sent', '₹579 unpaid', 'attention', 'KOT', false],
    [
      'T4 partly sent',
      seeded.partlySent,
      '1 new item not sent',
      '₹730 unpaid',
      'attention',
      'KOT',
      false,
    ],
    [
      'T6 phone, in kitchen',
      seeded.cooking,
      'In kitchen',
      '₹400 unpaid',
      'toPay',
      'Pay ₹400',
      true,
    ],
    [
      'T7 phone, served, unpaid',
      seeded.delivered,
      'Served',
      '₹440 unpaid',
      'toPay',
      'Pay ₹440',
      false,
    ],
    [
      'T9 Vikram, paid, in kitchen',
      seeded.paidCooking,
      'In kitchen',
      'Paid ✓ ₹350',
      'paid',
      'Served',
      false,
    ],
  ] as const)('%s', (_name, s, food, bill, state, main, served) => {
    const status = guestStatus(s);
    expect(status).toMatchObject({ foodText: food, billText: bill, state, served });
    expect(status.main?.label).toBe(main);
    expect(tableState(table(s))).toBe(state);
  });

  it('T5 phone order waiting: accept and send, also before the queue has loaded', () => {
    const ready = guestStatus(seeded.waiting, [order('READY')]);
    expect(ready).toMatchObject({
      foodText: 'Waiting for you',
      billText: '₹560 unpaid',
      state: 'attention',
    });
    expect(ready.main).toEqual({ kind: 'accept', label: 'Accept & KOT' });
    expect(guestStatus(seeded.waiting).main?.kind).toBe('accept');
    // A sent order whose bill did not finish is sent again.
    expect(guestStatus(seeded.waiting, [order('SENT', { kotPending: true })]).main?.kind).toBe(
      'accept',
    );
    expect(guestStatus({ ...seeded.waiting, waitingCount: 2 }).foodText).toBe(
      'Waiting for you · 2 orders',
    );
  });

  it('T9 Sneha says she paid: check it first', () => {
    const status = guestStatus(seeded.claim, [order('CUSTOMER_SAYS_PAID')]);
    expect(status).toMatchObject({ billText: 'Guest says paid, check it', state: 'attention' });
    expect(status.main).toEqual({ kind: 'checkPayment', label: 'Check payment' });
  });

  it('a pay-first order nobody paid is paid; with nothing due it is checked', () => {
    expect(
      guestStatus(seeded.claim, [order('AWAITING_PAYMENT', { balance: 709 })]).main?.kind,
    ).toBe('pay');
    expect(
      guestStatus({ ...seeded.claim, amountDue: 0 }, [order('AWAITING_PAYMENT')]).main?.kind,
    ).toBe('checkPayment');
  });

  it('paid and in the kitchen: Served is the main button and Free table waits in the menu (F5)', () => {
    const status = guestStatus(seeded.paidCooking);
    expect(status.main?.kind).toBe('served');
    expect(status.freeInMenu).toBe(true);
    // Served: the server frees the table; until the board is read again, Free table is the button.
    const done = guestStatus({ ...seeded.paidCooking, inKitchenCount: 0, cookingCount: 0 });
    expect(done).toMatchObject({ foodText: 'Served', billText: 'Paid ✓ ₹350', freeInMenu: false });
    expect(done.main).toEqual({ kind: 'free', label: 'Free table' });
  });

  it('served, then a new round: in the kitchen again; undo only while served', () => {
    expect(guestStatus(seeded.served).undoServed).toBe(true);
    expect(guestStatus({ ...seeded.served, servedAt: null }).undoServed).toBe(false);
    const again = guestStatus({ ...seeded.served, inKitchenCount: 1 });
    expect(again).toMatchObject({ food: 'inKitchen', served: true, undoServed: false });
    const more = guestStatus({ ...seeded.served, unsentCount: 1 });
    expect(more.foodText).toBe('1 new item not sent');
  });

  it('money to hand back: Return, with Served beside it while cooking', () => {
    const back = session({
      ...counts,
      amountDue: 0,
      amountPaid: 1000,
      amountToReturn: 76,
      itemCount: 2,
    });
    expect(guestStatus(back)).toMatchObject({ billText: 'Return ₹76 to guest', state: 'toPay' });
    expect(guestStatus(back).main?.label).toBe('Return ₹76');
    expect(guestStatus({ ...back, inKitchenCount: 1 }).served).toBe(true);
  });

  it('a bill the guest paid in full from the table is closed; an empty one has nothing', () => {
    const prepaid = session({ ...counts, amountDue: 0, amountPaid: 500, itemCount: 2 });
    expect(guestStatus(prepaid).main).toEqual({ kind: 'closeBill', label: 'Close bill' });
    const empty = session({ ...counts, amountDue: 0, itemCount: 0 });
    expect(guestStatus(empty)).toMatchObject({
      foodText: 'Nothing ordered yet',
      billText: 'Nothing to pay yet',
      main: null,
    });
  });

  it('a stalled order is sent again and needs you', () => {
    const stalled = guestStatus(session({ ...counts, stalledCount: 1 }));
    expect(stalled).toMatchObject({ foodText: 'Sending did not finish', state: 'attention' });
    expect(stalled.main?.kind).toBe('send');
  });

  it('two guests: the table takes the most urgent colour', () => {
    // T8: one waiting, one cooking.
    expect(tableState(table(seeded.cooking, { ...seeded.waiting, groupId: 'g2' }))).toBe(
      'attention',
    );
    // T9: an unconfirmed claim beside a prepaid guest.
    expect(
      tableState(table(seeded.claim, seeded.paidCooking), (s) =>
        s.groupId === 'g1' ? [order('CUSTOMER_SAYS_PAID')] : [],
      ),
    ).toBe('attention');
    expect(tableState(table(seeded.paidCooking))).toBe('paid');
    expect(tableState(table())).toBe('free');
  });

  it('phone guests carry the mark: by the board count, else by the order lists', () => {
    expect(isPhoneGuest(seeded.delivered, [])).toBe(true);
    expect(isPhoneGuest(seeded.inKitchen, [])).toBe(false);
    const older = session();
    expect(isPhoneGuest(older, [{ groupId: 'g1' }])).toBe(true);
    expect(isPhoneGuest(older, [{ groupId: 'g9' }])).toBe(false);
  });

  it('an older server (no inKitchenCount): no Served step, Cooking still shows, Free table as before', () => {
    const old = session();
    expect(guestStatus(old)).toMatchObject({
      foodText: 'Sent to kitchen',
      billText: '₹924 unpaid',
      served: false,
    });
    expect(guestStatus(old).main?.label).toBe('Pay ₹924');
    const cooking = guestStatus(session({ cookingCount: 1 }));
    expect(cooking).toMatchObject({ foodText: 'In kitchen', served: false });
    const paidOnly = guestStatus(
      session({ ...noBill, amountDue: 0, amountPaid: 350, paidOnly: true, cookingCount: 1 }),
    );
    expect(paidOnly.main?.kind).toBe('free');
    expect(paidOnly.freeInMenu).toBe(false);
    expect(itemsLabel(old)).toBe('View items');
    expect(itemsLabel(seeded.inKitchen)).toBe('8 items');
    expect(itemsLabel(session({ itemCount: 1 }))).toBe('1 item');
  });
});

describe('a paid table stays taken until served (G1, G2, G5)', () => {
  const counts = { unsentCount: 0, cookingCount: 0, inKitchenCount: 0, phoneOrderCount: 0 };
  // T1 after Pay with Cash, food still in the kitchen: what the server sends (G-R1).
  const paidInKitchen = session({
    ...counts,
    billStatus: 'COMPLETED',
    amountDue: 0,
    paidOnly: true,
    itemCount: 9,
    inKitchenCount: 1,
    paidNotServed: true,
    lastPaymentMode: 'CASH',
    lastPaymentAt: '2026-12-31T05:00:00Z',
    lastPaymentAmount: 860,
  });

  it('reads Paid, keeps the pale green, and Served is the main button; Free table is in ⋯', () => {
    expect(guestStatus(paidInKitchen)).toMatchObject({
      foodText: 'In kitchen',
      bill: 'paid',
      billText: 'Paid ✓ ₹860 · Cash · 10:30 am',
      state: 'paid',
      main: { kind: 'served', label: 'Served' },
      served: false,
      freeInMenu: true,
    });
    expect(tableState(table(paidInKitchen))).toBe('paid');
    expect(isPaidNotServed(paidInKitchen)).toBe(true);
  });

  it('a paid bill has nothing to open: the panel opens on the guest, not on the bill', () => {
    expect(openBillOf(paidInKitchen)).toBeNull();
  });

  it('an older API (no paidNotServed) is not paid-not-served', () => {
    expect(isPaidNotServed(session())).toBe(false);
  });

  it('says how and when a phone order was paid, and when a guest says they paid', () => {
    const prepaid = session({
      ...counts,
      purchaseId: null,
      billStatus: null,
      amountDue: 0,
      amountPaid: 350,
      paidOnly: true,
      inKitchenCount: 1,
      lastPaymentMode: 'UPI',
      lastPaymentAt: '2026-12-31T04:55:00Z',
      lastPaymentAmount: 350,
    });
    expect(guestStatus(prepaid).billText).toBe('Paid ✓ ₹350 · UPI · 10:25 am');
    const claim = session({
      ...counts,
      purchaseId: null,
      billStatus: null,
      waitingCount: 1,
      paidClaimedAt: '2026-12-31T05:00:00Z',
    });
    expect(guestStatus(claim, [{ status: 'CUSTOMER_SAYS_PAID', kotPending: false }]).billText).toBe(
      'Guest says paid at 10:30 am, check it',
    );
    // The queue's time when the board has none.
    expect(
      guestStatus({ ...claim, paidClaimedAt: undefined }, [
        { status: 'CUSTOMER_SAYS_PAID', kotPending: false, paidClaimedAt: '2026-12-31T05:05:00Z' },
      ]).billText,
    ).toBe('Guest says paid at 10:35 am, check it');
  });

  it('names payment modes in plain words', () => {
    expect(paymentModeText('CASH')).toBe('Cash');
    expect(paymentModeText('online')).toBe('Online');
    expect(paymentModeText('WALLET')).toBe('WALLET');
    expect(paymentModeText(null)).toBe('');
  });
});

describe('board header numbers', () => {
  it('counts taken and free tables and adds up what is due', () => {
    const tables = [
      table(session({ amountDue: 860 })),
      table(session({ amountDue: 590 }), session({ amountDue: 370.5 })),
      table(session({ amountDue: 0 })),
      table(),
    ];
    expect(boardTotals(tables)).toEqual({ taken: 3, free: 1, toCollect: 1820.5 });
    expect(boardTotals([])).toEqual({ taken: 0, free: 0, toCollect: 0 });
  });

  it('writes the amount the Indian way, without paise for whole rupees', () => {
    expect(toCollectText(4338)).toBe('₹4,338 to collect');
    expect(toCollectText(123456.5)).toBe('₹1,23,456.50 to collect');
    expect(toCollectText(0)).toBe('');
  });
});

describe('pay first (QR ordering "Before cooking")', () => {
  const notSent = session({
    unsentCount: 3,
    cookingCount: 0,
    inKitchenCount: 0,
    phoneOrderCount: 0,
    amountDue: 579,
    itemCount: 4,
  });

  it("makes an unsent, unpaid bill's main button Pay instead of KOT", () => {
    expect(guestStatus(notSent).main).toEqual({ kind: 'send', label: 'KOT' });
    expect(guestStatus(notSent, [], true).main).toEqual({ kind: 'pay', label: 'Pay ₹579' });
  });

  it('still sends when the bill is already paid', () => {
    const paid = { ...notSent, amountDue: 0, amountPaid: 579 };
    expect(guestStatus(paid, [], true).main?.kind).not.toBe('pay');
  });
});
