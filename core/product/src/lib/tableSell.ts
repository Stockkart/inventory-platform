/** The cafe table a Sell or checkout screen works for. It rides in the address, so it survives a reload. */
export interface TableContext {
  tableId: string;
  tableName: string;
  /** The shop allows several customers at one table, so another bill may be started there. */
  multiple: boolean;
}

export function readTableContext(params: URLSearchParams): TableContext | null {
  const tableId = params.get('tableId');
  if (!tableId) return null;
  return {
    tableId,
    tableName: params.get('table') || 'Table',
    multiple: params.get('multi') === '1',
  };
}

function href(path: string, table: TableContext, purchaseId?: string): string {
  const params = new URLSearchParams({ tableId: table.tableId, table: table.tableName });
  if (table.multiple) params.set('multi', '1');
  if (purchaseId) params.set('purchaseId', purchaseId);
  return `${path}?${params}`;
}

/** Sell for the table: on that bill, or on a new one that the first item creates. */
export function tableSellHref(table: TableContext, purchaseId?: string): string {
  return href('/dashboard/menu-sell', table, purchaseId);
}

export function tableCheckoutHref(table: TableContext, purchaseId: string): string {
  return href('/dashboard/checkout', table, purchaseId);
}
