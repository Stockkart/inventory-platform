import { Navigate, useSearchParams } from 'react-router';
import { ScanSellPage, tableSellHref } from '@inventory-platform/product';

/**
 * Cafe Sell uses the same ScanSellPage as medical/SKU sell.
 * When shop verticalId is `cafe`, ScanSellPage renders the menu catalog,
 * direct-stock picker, and quotation stack (same layout as Sell Estimate).
 *
 * A table's order is no longer a page: an old link to Sell with a table lands on the Dine In
 * board with that table's order panel open (cafe-dine-in-ux E4).
 */
export function MenuSellPage() {
  const [params] = useSearchParams();
  const tableId = params.get('tableId');
  if (tableId) {
    return (
      <Navigate replace to={tableSellHref({ tableId }, params.get('purchaseId') ?? undefined)} />
    );
  }
  return <ScanSellPage />;
}

export function meta() {
  return [
    { title: 'Counter - StockKart' },
    { name: 'description', content: 'Take-away and walk-in orders from the menu' },
  ];
}
