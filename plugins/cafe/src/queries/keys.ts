import { createQueryKeyFactory } from '@inventory-platform/query';

const base = createQueryKeyFactory('cafe-kot');

const menuBase = createQueryKeyFactory('cafe-menu');

export const cafeMenuKeys = {
  ...menuBase,
  /** Sell-direct stock lots a menu section can place, with their price and stock. */
  sellDirectLots: () => [...menuBase.all, 'sell-direct-lots'] as const,
};

export const cafeKotKeys = {
  ...base,
  /** Tickets already issued for one bill. Scoped by purchase so switching carts refetches. */
  billKots: (purchaseId: string) => [...base.all, 'bill', purchaseId] as const,
  /** The counter's paid tokens waiting for food. */
  counterWaiting: () => [...base.all, 'counter-waiting'] as const,
};

const tablesBase = createQueryKeyFactory('cafe-tables');

export const cafeTableKeys = {
  ...tablesBase,
  list: () => [...tablesBase.all, 'list'] as const,
  settings: () => [...tablesBase.all, 'settings'] as const,
  board: () => [...tablesBase.all, 'board'] as const,
  shopQr: () => [...tablesBase.all, 'shop-qr'] as const,
};

const ordersBase = createQueryKeyFactory('cafe-table-orders');

export const cafeTableOrderKeys = {
  ...ordersBase,
  queue: () => [...ordersBase.all, 'queue'] as const,
  groups: () => [...ordersBase.all, 'groups'] as const,
  kitchen: () => [...ordersBase.all, 'kitchen'] as const,
  captains: () => [...ordersBase.all, 'captains'] as const,
};

const recipesBase = createQueryKeyFactory('cafe-recipes');

export const cafeRecipeKeys = {
  ...recipesBase,
  list: (missing: boolean) => [...recipesBase.all, 'list', { missing }] as const,
  suggestions: () => [...recipesBase.all, 'suggestions'] as const,
};

const stockBase = createQueryKeyFactory('cafe-stock');

export const cafeStockKeys = {
  ...stockBase,
  sheet: () => [...stockBase.all, 'sheet'] as const,
  counts: () => [...stockBase.all, 'counts'] as const,
  report: (from: string, to: string) => [...stockBase.all, 'report', { from, to }] as const,
};
