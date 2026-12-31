import { useAuthStore } from '@inventory-platform/session';
import type { SellCatalog } from '@inventory-platform/product/types';
import { sellCatalogApi } from '../api/sell-catalog.api';

/**
 * The cafe menu as it was last read, kept for the Dine In order panel: the board reads it when
 * it opens, so the panel shows dishes at once and brings them up to date behind
 * (cafe-dine-in-ux E7). One shop at a time; another shop's menu is never shown.
 */
let kept: { shopKey: string; catalog: SellCatalog } | null = null;
let loading: { shopKey: string; request: Promise<void> } | null = null;

export function sellCatalogShopKey(): string {
  return useAuthStore.getState().user?.shopId ?? '__me__';
}

/** The menu read earlier for this shop, if any. */
export function keptSellCatalog(shopKey: string): SellCatalog | null {
  return kept?.shopKey === shopKey ? kept.catalog : null;
}

export function keepSellCatalog(shopKey: string, catalog: SellCatalog): void {
  kept = { shopKey, catalog };
}

/** Reads the menu ahead of the first order. Failing is silent: the panel reads it again. */
export function preloadSellCatalog(): Promise<void> {
  const shopKey = sellCatalogShopKey();
  if (loading?.shopKey === shopKey) return loading.request;
  const request = sellCatalogApi
    .get()
    .then(
      (catalog) => keepSellCatalog(shopKey, catalog),
      () => undefined,
    )
    .finally(() => {
      if (loading?.request === request) loading = null;
    });
  loading = { shopKey, request };
  return request;
}

/** Test helper. */
export function resetSellCatalogPreloadForTests(): void {
  kept = null;
  loading = null;
}
