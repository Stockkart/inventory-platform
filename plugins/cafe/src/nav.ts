import type { NavContribution } from '@inventory-platform/routing';

export const cafeNav: NavContribution = {
  groupId: 'cafe',
  label: 'Cafe',
  icon: 'coffee',
  items: [
    {
      path: '/dashboard/product-entry',
      label: 'Ingredient Registration',
      icon: 'package',
    },
    {
      path: '/dashboard/manual-stock',
      label: 'Ingredient Search',
      icon: 'search',
    },
    { path: '/dashboard/menu', label: 'Menu', icon: 'clipboard-list' },
    // Owner / manager only: the shell's access filter hides it from everyone else.
    { path: '/dashboard/cafe-recipes', label: 'Recipes', icon: 'book-open' },
    {
      path: '/dashboard/cafe-tables',
      label: 'Tables & QR',
      icon: 'barcode',
      requiresFeature: 'CAFE_QR_ORDERING',
    },
    {
      path: '/dashboard/cafe-orders',
      label: 'Table orders',
      icon: 'receipt',
      requiresFeature: 'CAFE_QR_ORDERING',
    },
    // Kitchen tickets are issued from this screen: Print KOT sits with the order it punches
    // (`ui/CafeKotBar.tsx`, mounted through `VerticalPlugin.sellActions`). There is no
    // separate KOT screen, and so no nav entry for one.
    { path: '/dashboard/menu-sell', label: 'Sell', icon: 'shopping-cart' },
  ],
};
