import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type { NewShopVoucher, ShopVoucher, ShopVoucherList } from '../model/voucher.types';
import { VOUCHER_ENDPOINTS } from './endpoints';

export const voucherApi = {
  list: async (): Promise<ShopVoucherList> => {
    const response = await apiClient.get<ApiResponse<ShopVoucherList>>(VOUCHER_ENDPOINTS.BASE);
    return response.data;
  },

  create: async (data: NewShopVoucher): Promise<ShopVoucher> => {
    const response = await apiClient.post<ApiResponse<ShopVoucher>>(VOUCHER_ENDPOINTS.BASE, data);
    return response.data;
  },

  setActive: async (code: string, active: boolean): Promise<ShopVoucher> => {
    const response = await apiClient.put<ApiResponse<ShopVoucher>>(
      `${VOUCHER_ENDPOINTS.ONE(code)}/active`,
      { active },
    );
    return response.data;
  },

  remove: async (code: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(VOUCHER_ENDPOINTS.ONE(code));
  },
};
