import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import { TABLE_FOOD_ENDPOINTS as E } from './endpoints';

interface Board {
  tables: { sessions: { groupId: string; purchaseId: string | null }[] }[];
}

interface CookingOrder {
  id: string;
  groupId: string;
  /** On the table's paid bill, not on a bill of its own. */
  tableBillPaid?: boolean;
}

export const tableFoodApi = {
  /** The party an open table bill belongs to; null when no table has it. A paid bill has none. */
  partyOf: async (purchaseId: string): Promise<string | null> => {
    const board = (await apiClient.get<ApiResponse<Board>>(E.BOARD)).data;
    const session = board.tables
      .flatMap((table) => table.sessions)
      .find((s) => s.purchaseId === purchaseId);
    return session?.groupId ?? null;
  },

  /** The party's orders still in the kitchen, phone orders with bills of their own included. */
  cooking: async (groupId: string): Promise<string[]> => {
    const kitchen = await apiClient.get<ApiResponse<{ cooking: CookingOrder[] }>>(E.KITCHEN);
    return (
      kitchen.data.cooking
        .filter((order) => order.groupId === groupId)
        // The table bill's orders last: the API ends the session on one of those.
        .sort((a, b) => Number(a.tableBillPaid ?? false) - Number(b.tableBillPaid ?? false))
        .map((order) => order.id)
    );
  },

  /** One at a time: the last one frees the table. */
  markServed: async (orderIds: string[]): Promise<void> => {
    for (const id of orderIds) {
      await apiClient.post<ApiResponse<unknown>>(E.DELIVERED(id));
    }
  },
};
