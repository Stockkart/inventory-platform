import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import { CAFE_TABLE_ENDPOINTS } from './endpoints';
import type {
  CafeQrSettings,
  CafeQrSettingsInput,
  CafeTable,
  CafeTableInput,
  TableBoard,
} from '../types/tables';

export const cafeTablesApi = {
  list: async (): Promise<CafeTable[]> =>
    (await apiClient.get<ApiResponse<CafeTable[]>>(CAFE_TABLE_ENDPOINTS.TABLES)).data,

  /** The Dine In grid: every table with the sessions holding it. */
  board: async (): Promise<TableBoard> =>
    (await apiClient.get<ApiResponse<TableBoard>>(CAFE_TABLE_ENDPOINTS.BOARD)).data,

  create: async (input: CafeTableInput): Promise<CafeTable> =>
    (await apiClient.post<ApiResponse<CafeTable>>(CAFE_TABLE_ENDPOINTS.TABLES, input)).data,

  update: async (tableId: string, input: CafeTableInput): Promise<CafeTable> =>
    (await apiClient.patch<ApiResponse<CafeTable>>(CAFE_TABLE_ENDPOINTS.TABLE(tableId), input))
      .data,

  remove: async (tableId: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(CAFE_TABLE_ENDPOINTS.TABLE(tableId));
  },

  /** Issues a new QR token; the printed code of the old one stops working. */
  regenerateQr: async (tableId: string): Promise<CafeTable> =>
    (await apiClient.post<ApiResponse<CafeTable>>(CAFE_TABLE_ENDPOINTS.REGENERATE_QR(tableId)))
      .data,

  /** The Shop QR: guests order with no table and get a token; staff assign a table later. */
  shopQr: async (): Promise<CafeTable> =>
    (await apiClient.get<ApiResponse<CafeTable>>(CAFE_TABLE_ENDPOINTS.SHOP_QR)).data,

  regenerateShopQr: async (): Promise<CafeTable> =>
    (await apiClient.post<ApiResponse<CafeTable>>(CAFE_TABLE_ENDPOINTS.REGENERATE_SHOP_QR)).data,

  getSettings: async (): Promise<CafeQrSettings> =>
    (await apiClient.get<ApiResponse<CafeQrSettings>>(CAFE_TABLE_ENDPOINTS.QR_SETTINGS)).data,

  saveSettings: async (input: CafeQrSettingsInput): Promise<CafeQrSettings> =>
    (await apiClient.put<ApiResponse<CafeQrSettings>>(CAFE_TABLE_ENDPOINTS.QR_SETTINGS, input))
      .data,
};
