import type { NavContribution } from '@inventory-platform/routing';

export const productNav: NavContribution = {
  groupId: 'products',
  label: 'Products & Sales',
  icon: 'package',
  items: [
    {
      path: '/dashboard/entry-estimates',
      label: 'Entry Estimate',
      icon: 'clipboard-list',
    },
    {
      path: '/dashboard/product-entry',
      label: 'Product Entry',
      icon: 'package',
    },
    {
      path: '/dashboard/product-search',
      label: 'Product Search',
      icon: 'search',
    },
    {
      path: '/dashboard/barcodes',
      label: 'Barcodes',
      icon: 'barcode',
      requiresFeature: 'BARCODE_GENERATOR',
    },
    {
      path: '/dashboard/stock-corrections',
      label: 'Stock corrections',
      icon: 'wrench',
    },
    { path: '/dashboard/restock', label: 'Restock', icon: 'shopping-cart' },
    { path: '/dashboard/estimates', label: 'Sell Estimate', icon: 'receipt' },
    { path: '/dashboard/scan-sell', label: 'Scan and Sell', icon: 'smartphone' },
    { path: '/dashboard/history', label: 'History', icon: 'scroll-text' },
  ],
};

export const productReturnsNav: NavContribution = {
  groupId: 'returns',
  label: 'Returns',
  icon: 'undo-2',
  items: [
    {
      path: '/dashboard/refund',
      label: 'Return to customer',
      icon: 'undo-2',
    },
    {
      path: '/dashboard/vendor-return',
      label: 'Return to vendor',
      icon: 'upload',
    },
  ],
};

export const productHistoryNav: NavContribution = {
  groupId: 'products',
  label: 'Products & Sales',
  icon: 'package',
  items: [{ path: '/dashboard/history', label: 'History', icon: 'scroll-text' }],
};
