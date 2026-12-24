import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@inventory-platform/api-client';
import type { ShopMenu } from '@inventory-platform/contracts';
import { shopMenuApi } from './menu.api';

vi.mock('@inventory-platform/api-client', () => ({
  apiClient: { get: vi.fn(), put: vi.fn(), patch: vi.fn(), getBlob: vi.fn() },
}));

const menu: ShopMenu = {
  revision: 3,
  sections: [{ id: 's1', title: 'Mains', sortOrder: 0, items: [] }],
  menuPricesIncludeGst: false,
  extraGroups: [
    {
      id: 'add-ons',
      name: 'Add-ons',
      required: false,
      min: 0,
      max: 2,
      options: [{ id: 'cheese', name: 'Cheese', price: 20 }],
    },
  ],
};

/** What travels: a key left undefined is not sent, and the API then keeps the stored value. */
function sentBody() {
  return JSON.parse(JSON.stringify(vi.mocked(apiClient.put).mock.calls[0][1]));
}

describe('shopMenuApi.put', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.put).mockResolvedValue({ data: menu });
  });

  it('sends the GST choice and the shared extras with the menu', async () => {
    const saved = await shopMenuApi.put({ ...menu, id: 'menu-1', updatedBy: 'user-1' });

    expect(sentBody()).toEqual(menu);
    expect(saved).toBe(menu);
  });

  it('sends an empty list of extras, which clears them', async () => {
    await shopMenuApi.put({ ...menu, extraGroups: [] });

    expect(sentBody().extraGroups).toEqual([]);
  });

  it('leaves out what the caller left out, so the API keeps what it stored', async () => {
    const { revision, sections } = menu;
    await shopMenuApi.put({ revision, sections });

    expect(sentBody()).toEqual({ revision, sections });
  });
});
