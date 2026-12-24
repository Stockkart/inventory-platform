import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type { ShopMenu } from '@inventory-platform/contracts';
import { SHOP_SELL_ENDPOINTS } from './endpoints';

export const shopMenuApi = {
  get: async (): Promise<ShopMenu> => {
    const response = await apiClient.get<ApiResponse<ShopMenu>>(SHOP_SELL_ENDPOINTS.ME_MENU);
    return response.data;
  },

  /** The API keeps its stored GST choice and extras when these are left out; `[]` clears the extras. */
  put: async (menu: ShopMenu): Promise<ShopMenu> => {
    const response = await apiClient.put<ApiResponse<ShopMenu>>(SHOP_SELL_ENDPOINTS.ME_MENU, {
      revision: menu.revision,
      sections: menu.sections,
      menuPricesIncludeGst: menu.menuPricesIncludeGst,
      extraGroups: menu.extraGroups,
    });
    return response.data;
  },

  /**
   * Marks dishes available or sold out. Open to every member of the shop, unlike `put`; changes
   * nothing else and answers with the menu's new revision.
   */
  setAvailability: async (
    items: { id: string; available: boolean }[],
  ): Promise<{ revision: number }> => {
    const response = await apiClient.patch<ApiResponse<{ revision: number }>>(
      SHOP_SELL_ENDPOINTS.ME_MENU_AVAILABILITY,
      { items },
    );
    return response.data;
  },

  /** Stores a dish photo (the server shrinks it) and answers with its key; Save puts it on the dish. */
  uploadPhoto: async (file: File): Promise<{ photoKey: string }> => {
    const form = new FormData();
    form.append('file', file);
    const response = await apiClient.put<ApiResponse<{ photoKey: string }>>(
      SHOP_SELL_ENDPOINTS.ME_MENU_PHOTOS,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return response.data;
  },

  /** The stored photo. It needs the session, so show it from an object URL, not a plain link. */
  photoBlob: (key: string): Promise<Blob> =>
    apiClient.getBlob(`${SHOP_SELL_ENDPOINTS.ME_MENU_PHOTOS}?key=${encodeURIComponent(key)}`),
};
