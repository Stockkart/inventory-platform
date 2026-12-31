import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import { CAFE_TABLE_ORDER_ENDPOINTS as E } from './endpoints';
import type {
  CaptainChoices,
  TableGroup,
  TableOrder,
  TableOrderEditLine,
  TableOrderKitchen,
  TableOrderKotResult,
  TableOrderPayInput,
  TableOrderPaymentInput,
  TableServed,
} from '../types/tableOrders';

export const cafeTableOrdersApi = {
  queue: async (): Promise<TableOrder[]> =>
    (await apiClient.get<ApiResponse<TableOrder[]>>(E.ORDERS)).data,

  groups: async (): Promise<TableGroup[]> =>
    (await apiClient.get<ApiResponse<TableGroup[]>>(E.GROUPS)).data,

  /** Replaces the order's lines; the server re-prices them and re-takes the stock holds. */
  edit: async (orderId: string, lines: TableOrderEditLine[]): Promise<TableOrder> =>
    (await apiClient.patch<ApiResponse<TableOrder>>(E.ORDER(orderId), { lines })).data,

  addPayment: async (orderId: string, input: TableOrderPayInput): Promise<TableOrder> =>
    (await apiClient.post<ApiResponse<TableOrder>>(E.PAYMENTS(orderId), input)).data,

  addRefund: async (orderId: string, input: TableOrderPaymentInput): Promise<TableOrder> =>
    (await apiClient.post<ApiResponse<TableOrder>>(E.REFUNDS(orderId), input)).data,

  reject: async (orderId: string, reason?: string): Promise<TableOrder> =>
    (await apiClient.post<ApiResponse<TableOrder>>(E.REJECT(orderId), { reason })).data,

  move: async (orderId: string, groupId: string): Promise<TableOrder> =>
    (await apiClient.post<ApiResponse<TableOrder>>(E.MOVE(orderId), { groupId })).data,

  /** Puts the order on the session's bill and punches the ticket; the caller prints the tickets. */
  kot: async (orderId: string): Promise<TableOrderKotResult> =>
    (await apiClient.post<ApiResponse<TableOrderKotResult>>(E.KOT(orderId))).data,

  kitchen: async (): Promise<TableOrderKitchen> =>
    (await apiClient.get<ApiResponse<TableOrderKitchen>>(E.KITCHEN)).data,

  delivered: async (orderId: string): Promise<TableOrder> =>
    (await apiClient.post<ApiResponse<TableOrder>>(E.DELIVERED(orderId))).data,

  undoDelivered: async (orderId: string): Promise<TableOrder> =>
    (await apiClient.delete<ApiResponse<TableOrder>>(E.DELIVERED(orderId))).data,

  /**
   * Served: the guest's kitchen rounds and phone orders in the kitchen (cafe-dine-in-ux F3, F4).
   * One key per press; a retry with the same key marks nothing again.
   */
  served: async (groupId: string, idempotencyKey: string): Promise<TableServed> =>
    (
      await apiClient.post<ApiResponse<TableServed>>(E.SERVED(groupId), undefined, {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
    ).data,

  /** "Not served yet": takes back the guest's last Served press. */
  notServed: async (groupId: string, idempotencyKey: string): Promise<TableServed> =>
    (
      await apiClient.delete<ApiResponse<TableServed>>(E.SERVED(groupId), {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
    ).data,

  /** The order's tickets and its own bill as one PDF; printed tickets come stamped REPRINT. */
  printPdf: (orderId: string, bill: boolean, reprint?: boolean): Promise<Blob> =>
    apiClient.postBlob(E.PRINT(orderId, bill, reprint)),

  /** The same documents one by one, base64. */
  printParts: async (orderId: string, bill: boolean, reprint?: boolean): Promise<string[]> =>
    (await apiClient.post<ApiResponse<string[]>>(E.PRINT_PARTS(orderId, bill, reprint))).data,

  mergeGroup: async (groupId: string, intoGroupId: string): Promise<void> => {
    await apiClient.post<ApiResponse<null>>(E.MERGE(groupId), { groupId: intoGroupId });
  },

  /** Moves the guest (session, its orders and open bill) to another table (cafe-dine-in-ux H3). */
  moveToTable: async (groupId: string, tableId: string): Promise<void> => {
    await apiClient.post<ApiResponse<null>>(E.MOVE_TABLE(groupId), { tableId });
  },

  closeGroup: async (groupId: string): Promise<void> => {
    await apiClient.post<ApiResponse<null>>(E.CLOSE(groupId));
  },

  /** Who can be picked as captain: employees and the shop's logins, and the recent captains (I6). */
  captainChoices: async (): Promise<CaptainChoices> =>
    (await apiClient.get<ApiResponse<CaptainChoices>>(E.CAPTAIN_CHOICES)).data,

  /** Blank takes the name off. */
  setCaptain: async (groupId: string, name: string): Promise<void> => {
    await apiClient.put<ApiResponse<null>>(E.CAPTAIN(groupId), { name });
  },
};
