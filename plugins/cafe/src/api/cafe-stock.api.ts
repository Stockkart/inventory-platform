import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import { CAFE_STOCK_ENDPOINTS } from './endpoints';
import type {
  CafeStockCount,
  CafeStockReport,
  CafeStockSheet,
  CafeWaste,
  RecordCafeWasteInput,
  SaveCafeStockCountInput,
} from '../types/stock';

export const cafeStockApi = {
  /** Any staff member. A repeated `requestId` returns the stored entry, never a second one. */
  throwAway: async (input: RecordCafeWasteInput): Promise<CafeWaste> =>
    (await apiClient.post<ApiResponse<CafeWaste>>(CAFE_STOCK_ENDPOINTS.WASTE, input)).data,

  /** Owner, manager or admin from here down. */
  sheet: async (): Promise<CafeStockSheet> =>
    (await apiClient.get<ApiResponse<CafeStockSheet>>(CAFE_STOCK_ENDPOINTS.COUNT_SHEET)).data,

  saveCount: async (input: SaveCafeStockCountInput): Promise<CafeStockCount> =>
    (await apiClient.post<ApiResponse<CafeStockCount>>(CAFE_STOCK_ENDPOINTS.COUNTS, input)).data,

  /** The latest 20 counts, newest first. */
  counts: async (): Promise<CafeStockCount[]> =>
    (await apiClient.get<ApiResponse<CafeStockCount[]>>(CAFE_STOCK_ENDPOINTS.COUNTS)).data,

  report: async (from: string, to: string): Promise<CafeStockReport> =>
    (
      await apiClient.get<ApiResponse<CafeStockReport>>(CAFE_STOCK_ENDPOINTS.COUNT_REPORT, {
        from,
        to,
      })
    ).data,
};
