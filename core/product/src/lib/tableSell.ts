/** The cafe table a Sell or checkout screen works for. It rides in the address, so it survives a reload. */
export interface TableContext {
  tableId: string;
  tableName: string;
  /** The shop allows several customers at one table, so another bill may be started there. */
  multiple: boolean;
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

function href(path: string, table: TableContext, purchaseId?: string): string {
  const params = new URLSearchParams({ tableId: table.tableId, table: table.tableName });
  if (table.multiple) params.set('multi', '1');
  if (purchaseId) params.set('purchaseId', purchaseId);
  return `${path}?${params}`;
}

/** Sell for the table: on that bill, or on a new one that the first item creates. */
export function tableSellHref(table: TableContext, purchaseId?: string): string {
  return href('/dashboard/menu-sell', table, purchaseId);
}

export function tableCheckoutHref(table: TableContext, purchaseId: string): string {
  return href('/dashboard/checkout', table, purchaseId);
}

/** The Dine In grid, where every table bill starts and ends. */
export const DINE_IN_PATH = '/dashboard/cafe-orders';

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
