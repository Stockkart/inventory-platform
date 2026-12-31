import { describe, expect, it } from 'vitest';
import {
  DINE_IN_PATH,
  canLeaveTable,
  customerRequest,
  hasCustomerDetails,
  isAnotherCustomer,
  isBillClosedError,
  readTableContext,
  sameCustomer,
  tableCheckoutHref,
  tablePageHref,
  tableSellHref,
  type BillCustomer,
} from './tableSell';

const table = { tableId: 't1', tableName: 'Garden & Bar 2', multiple: true };
const split = (href: string) => {
  const url = new URL(href, 'https://shop.test');
  return { path: url.pathname, params: url.searchParams };
};

describe('tableSell', () => {
  it('opens a table as the order panel on the Dine In board: the ids ride in the address', () => {
    const { path, params } = split(tableSellHref(table));
    expect(path).toBe(DINE_IN_PATH);
    expect(Array.from(params.keys())).toEqual(['tableId']);
    expect(params.get('tableId')).toBe('t1');
    expect(split(tableSellHref(table, 'p 1')).params.get('purchaseId')).toBe('p 1');
  });

  it('carries the table and the bill through a page address, whatever is in its name', () => {
    const one = { ...table, multiple: false };
    expect(readTableContext(split(tablePageHref('/dashboard/menu-sell', table)).params)).toEqual(
      table,
    );
    const { path, params } = split(tableCheckoutHref(one, 'p1'));
    expect(path).toBe('/dashboard/checkout');
    expect(params.get('purchaseId')).toBe('p1');
    expect(readTableContext(params)).toEqual(one);
  });

  it('is not a table address without a table id', () => {
    expect(readTableContext(new URLSearchParams('purchaseId=p1&table=T1'))).toBeNull();
  });
});

describe('canLeaveTable', () => {
  it('stays when a save failed, whatever is on the table', () => {
    expect(canLeaveTable(false, true, false)).toBe('stay');
    expect(canLeaveTable(false, false, true)).toBe('stay');
  });

  it('asks first when customer details would be lost', () => {
    expect(canLeaveTable(true, true, false)).toBe('confirm');
  });

  it('leaves when all is saved or there is nothing to lose', () => {
    expect(canLeaveTable(true, true, true)).toBe('leave');
    expect(canLeaveTable(true, false, false)).toBe('leave');
  });
});

describe('bill customer', () => {
  const none: BillCustomer = {
    customerId: '',
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    customerAddress: '',
    customerGstin: '',
    customerDlNo: '',
    customerPan: '',
    customerPartyType: 'CONSUMER',
  };

  it('does not take the General Customer id of a guest bill for a customer', () => {
    const guest = { ...none, customerId: 'general' };
    expect(hasCustomerDetails(guest)).toBe(false);
    expect(sameCustomer(guest, none)).toBe(true);
  });

  it('sees a changed name, a cleared name and another customer of the same name', () => {
    const rahul = { ...none, customerId: 'c1', customerName: 'Rahul' };
    expect(sameCustomer(rahul, { ...rahul, customerName: 'Rahul ' })).toBe(true);
    expect(sameCustomer(rahul, { ...rahul, customerName: 'Rahul K' })).toBe(false);
    expect(sameCustomer({ ...rahul, customerName: '' }, rahul)).toBe(false);
    expect(sameCustomer(rahul, { ...rahul, customerId: 'c2' })).toBe(false);
  });

  it('tells two customers of one name apart by id or phone, when both have it', () => {
    const priya = { ...none, customerId: 'c1', customerName: 'Priya', customerPhone: '9000000001' };
    expect(isAnotherCustomer(priya, { ...priya, customerId: 'c2' })).toBe(true);
    expect(
      isAnotherCustomer(priya, { ...priya, customerId: '', customerPhone: '9000000002' }),
    ).toBe(true);
    expect(isAnotherCustomer(priya, { ...none, customerName: 'Priya' })).toBe(false);
    expect(isAnotherCustomer(priya, { ...priya, customerPhone: '+91 90000 00001' })).toBe(false);
  });

  it('sends only the fields that are filled in', () => {
    expect(customerRequest({ ...none, customerName: ' Rahul ' })).toEqual({
      customerName: 'Rahul',
      customerPartyType: 'CONSUMER',
    });
  });
});

describe('isBillClosedError', () => {
  it('tells a settled bill from a lost connection', () => {
    const settled =
      'An unexpected error occurred while getting cart: Quotation is not open (status: COMPLETED)';
    expect(isBillClosedError({ status: 500, message: settled })).toBe(true);
    expect(isBillClosedError({ status: 404, message: 'Quotation not found' })).toBe(true);
    expect(isBillClosedError({ status: 0, message: 'Network error.' })).toBe(false);
    expect(isBillClosedError({ status: 503, message: 'The server is busy' })).toBe(false);
  });
});
