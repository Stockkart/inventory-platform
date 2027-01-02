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

  /** Stores the guest menu's logo (shrunk by the server to 512 px) and answers with its key. */
  uploadMenuLogo: async (file: Blob, name = 'logo'): Promise<{ photoKey: string }> => {
    const form = new FormData();
    form.append('file', file, name);
    return (
      await apiClient.put<ApiResponse<{ photoKey: string }>>(
        CAFE_TABLE_ENDPOINTS.MENU_LOGO_UPLOAD,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
    ).data;
  },

  /** Whether the shop has an invoice logo to copy; false on a server without bill images. */
  hasInvoiceLogo: async (): Promise<boolean> =>
    (
      await apiClient.get<ApiResponse<{ branding?: { logo?: { present?: boolean } } }>>(
        CAFE_TABLE_ENDPOINTS.INVOICE_SETTINGS,
      )
    ).data.branding?.logo?.present === true,

  invoiceLogo: (): Promise<Blob> => apiClient.getBlob(CAFE_TABLE_ENDPOINTS.INVOICE_LOGO),

  getSettings: async (): Promise<CafeQrSettings> =>
    (await apiClient.get<ApiResponse<CafeQrSettings>>(CAFE_TABLE_ENDPOINTS.QR_SETTINGS)).data,

  saveSettings: async (input: CafeQrSettingsInput): Promise<CafeQrSettings> =>
    (await apiClient.put<ApiResponse<CafeQrSettings>>(CAFE_TABLE_ENDPOINTS.QR_SETTINGS, input))
      .data,
};
