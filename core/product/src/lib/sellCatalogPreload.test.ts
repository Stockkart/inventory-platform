import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  keepSellCatalog,
  keptSellCatalog,
  preloadSellCatalog,
  resetSellCatalogPreloadForTests,
} from './sellCatalogPreload';

const api = vi.hoisted(() => ({ get: vi.fn() }));
const auth = vi.hoisted(() => ({ shopId: 's1' as string | undefined }));
vi.mock('../api/sell-catalog.api', () => ({ sellCatalogApi: api }));
vi.mock('@inventory-platform/session', () => ({
  useAuthStore: { getState: () => ({ user: { shopId: auth.shopId } }) },
}));

const menu = (name: string) => ({ menu: { sections: [{ name }] }, directStock: [] } as never);

describe('the menu read ahead for the order panel (cafe-dine-in-ux E7)', () => {
  beforeEach(() => {
    resetSellCatalogPreloadForTests();
    api.get.mockReset();
    auth.shopId = 's1';
  });

  it('keeps what it read for the shop that is open', async () => {
    api.get.mockResolvedValue(menu('Tea'));
    expect(keptSellCatalog('s1')).toBeNull();
    await preloadSellCatalog();
    expect(keptSellCatalog('s1')).toEqual(menu('Tea'));
  });

  it('reads once while a read is under way', async () => {
    api.get.mockResolvedValue(menu('Tea'));
    await Promise.all([preloadSellCatalog(), preloadSellCatalog()]);
    expect(api.get).toHaveBeenCalledTimes(1);
    await preloadSellCatalog();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('never shows one shop the menu of another', async () => {
    api.get.mockResolvedValue(menu('Tea'));
    await preloadSellCatalog();
    expect(keptSellCatalog('s2')).toBeNull();
    keepSellCatalog('s2', menu('Coffee'));
    expect(keptSellCatalog('s1')).toBeNull();
  });

  it('is silent when the read fails and keeps the last menu', async () => {
    keepSellCatalog('s1', menu('Tea'));
    api.get.mockRejectedValue(new Error('offline'));
    await expect(preloadSellCatalog()).resolves.toBeUndefined();
    expect(keptSellCatalog('s1')).toEqual(menu('Tea'));
  });
});
