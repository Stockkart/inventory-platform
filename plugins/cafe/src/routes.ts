import type { RouteModule } from '@inventory-platform/routing';

export const menuSellRoutes: RouteModule = {
  path: 'menu-sell',
  children: [{ path: '', file: 'routes/menu-sell.tsx', lazy: () => import('./routes/menu-sell') }],
};

export const menuAdminRoutes: RouteModule = {
  path: 'menu',
  children: [{ path: '', file: 'routes/menu.tsx', lazy: () => import('./routes/menu') }],
};

export const manualStockRoutes: RouteModule = {
  path: 'manual-stock',
  children: [
    { path: '', file: 'routes/manual-stock.tsx', lazy: () => import('./routes/manual-stock') },
  ],
};

export const cafeTablesRoutes: RouteModule = {
  path: 'cafe-tables',
  children: [
    { path: '', file: 'routes/cafe-tables.tsx', lazy: () => import('./routes/cafe-tables') },
  ],
};

export const cafeOrdersRoutes: RouteModule = {
  path: 'cafe-orders',
  children: [
    { path: '', file: 'routes/cafe-orders.tsx', lazy: () => import('./routes/cafe-orders') },
  ],
};

export const cafeRecipesRoutes: RouteModule = {
  path: 'cafe-recipes',
  children: [
    { path: '', file: 'routes/cafe-recipes.tsx', lazy: () => import('./routes/cafe-recipes') },
  ],
};

/** The page a table's QR code opens. Public (no login), so it is registered with the public routes. */
export const tableOrderRoutes: RouteModule = {
  path: 't/:qrToken',
  children: [
    { path: '', file: 'routes/table-order.tsx', lazy: () => import('./routes/table-order') },
  ],
};

export const cafeRoutes: RouteModule[] = [
  menuSellRoutes,
  menuAdminRoutes,
  manualStockRoutes,
  cafeTablesRoutes,
  cafeOrdersRoutes,
  cafeRecipesRoutes,
];
