import { describe, expect, it } from 'vitest';
import {
  arrivedAt,
  attentionText,
  guestName,
  moneyText,
  openFor,
  tileTarget,
} from './tableBoardView';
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

describe('tileTarget', () => {
  const sell = '/dashboard/menu-sell?tableId=t1&table=T1';

  it('a free table opens Sell for it', () => {
    expect(tileTarget(table(), false)).toEqual({ kind: 'sell', href: sell });
    expect(tileTarget(table(), true)).toEqual({ kind: 'sell', href: `${sell}&multi=1` });
  });

  it('one session with a bill opens Sell on that bill', () => {
    expect(tileTarget(table(session()), false)).toEqual({
      kind: 'sell',
      href: `${sell}&purchaseId=p1`,
    });
  });

  it('a bill whose payment was started opens its checkout', () => {
    expect(tileTarget(table(session({ billStatus: 'PENDING' })), false)).toEqual({
      kind: 'checkout',
      href: '/dashboard/checkout?tableId=t1&table=T1&purchaseId=p1',
    });
  });

  it.each([
    ['waiting orders', [session({ waitingCount: 1 })]],
    ['stalled orders', [session({ stalledCount: 1 })]],
    ['only paid orders', [session({ purchaseId: null, billStatus: null, paidOnly: true })]],
    ['only paid orders beside an empty bill', [session({ paidOnly: true })]],
    ['several sessions', [session(), session({ groupId: 'g2', purchaseId: 'p2' })]],
  ])('%s open the panel', (_name, sessions) => {
    expect(tileTarget(table(...sessions), false)).toEqual({ kind: 'panel' });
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

  it('shows the amount due, or Paid when nothing is', () => {
    expect(moneyText(session())).toBe('₹924.00');
    expect(moneyText(session({ amountDue: 0 }))).toBe('Paid');
  });

  it('says what goes back instead of Paid', () => {
    expect(moneyText(session({ amountDue: 0, amountToReturn: 350 }))).toBe('Return ₹350.00');
  });

  it('never says Paid while an order is waiting or stalled', () => {
    expect(moneyText(session({ amountDue: 0, waitingCount: 1 }))).toBe('');
    expect(moneyText(session({ amountDue: 0, stalledCount: 1 }))).toBe('');
    expect(moneyText(session({ amountDue: 120, waitingCount: 1 }))).toBe('₹120.00');
  });

  it('says what needs the cashier', () => {
    expect(attentionText(session())).toBe('');
    expect(attentionText(session({ waitingCount: 1 }))).toBe('1 new order');
    expect(attentionText(session({ waitingCount: 2, stalledCount: 1 }))).toBe(
      '2 new orders · 1 not finished',
    );
  });

  it.each([
    [-5, '00:00'],
    [14, '00:14'],
    [125, '02:05'],
    [50 * 60, '50:00'],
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
