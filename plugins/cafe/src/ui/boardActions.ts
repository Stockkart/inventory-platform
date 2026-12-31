import type { TableOrder, TableOrderPayInput } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';

/**
 * What a phone order offers the cashier (cafe-dine-in-ux H2). The Dine In page runs every one of
 * them with today's dialogs and API calls; the board's cards and the order panel only ask.
 */
export type TableOrderAction =
  | 'pay'
  | 'refund'
  | 'edit'
  | 'reject'
  /** Check payment → Not received: Reject with the reason filled in. */
  | 'notReceived'
  | 'move'
  | 'kot'
  | 'print'
  | 'delivered'
  | 'undo'
  | 'reprintKot'
  | 'reprintBill';

/** The page's orders and actions; its dialogs and its busy state are shared by the board and the panel. */
export interface TableOrderActions {
  /** The cashier's queue, every table. */
  orders: TableOrder[];
  /** Phone orders in the kitchen and not served. */
  cooking: TableOrder[];
  /** Phone orders served in the last day. */
  delivered: TableOrder[];
  ordersError: Error | null;
  busy: boolean;
  printPending: (orderId: string) => boolean;
  onAction: (action: TableOrderAction, order: TableOrder) => void;
  /** Check payment → Confirm: the payment, as Add payment saves it. True when it was saved. */
  onConfirmPayment: (order: TableOrder, input: TableOrderPayInput) => Promise<boolean>;
  onMerge: (session: BoardSession, table: BoardTable) => void;
  /** Move the guest to another table (H3). */
  onMoveTable: (session: BoardSession, table: BoardTable) => void;
  /** Free table: the session ends, nothing else changes. */
  onFree: (groupId: string) => void;
  /** Close session: the guest's waiting phone orders are rejected and the session ends. */
  onCloseSession: (session: BoardSession, table: BoardTable) => void;
}
