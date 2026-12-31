const id = (value: string) => encodeURIComponent(value);

export const CAFE_KOT_ENDPOINTS = {
  /** Punches the pending round on a cart. The server derives the delta; no request body. */
  PUNCH: (purchaseId: string) => `/cafe/purchases/${id(purchaseId)}/kots`,
  /** Every ticket a bill has already issued, newest first. A read: no Idempotency-Key. */
  BILL_KOTS: (purchaseId: string) => `/cafe/purchases/${id(purchaseId)}/kots`,
  KOT_DOCUMENT: (kotId: string) => `/cafe/kots/${id(kotId)}/document`,
  KOT_REPRINT: (kotId: string) => `/cafe/kots/${id(kotId)}/reprint`,
} as const;

export const CAFE_TABLE_ENDPOINTS = {
  TABLES: '/cafe/tables',
  BOARD: '/cafe/tables/board',
  TABLE: (tableId: string) => `/cafe/tables/${id(tableId)}`,
  REGENERATE_QR: (tableId: string) => `/cafe/tables/${id(tableId)}/qr/regenerate`,
  QR_SETTINGS: '/cafe/qr-settings',
} as const;

/** `reprint` left out lets the server stamp what it has handed out before. */
function printQuery(bill: boolean, reprint?: boolean): string {
  return reprint === undefined ? `bill=${bill}` : `bill=${bill}&reprint=${reprint}`;
}

export const CAFE_TABLE_ORDER_ENDPOINTS = {
  ORDERS: '/cafe/table-orders',
  ORDER: (orderId: string) => `/cafe/table-orders/${id(orderId)}`,
  PAYMENTS: (orderId: string) => `/cafe/table-orders/${id(orderId)}/payments`,
  REFUNDS: (orderId: string) => `/cafe/table-orders/${id(orderId)}/refunds`,
  REJECT: (orderId: string) => `/cafe/table-orders/${id(orderId)}/reject`,
  MOVE: (orderId: string) => `/cafe/table-orders/${id(orderId)}/move`,
  KOT: (orderId: string) => `/cafe/table-orders/${id(orderId)}/kot`,
  KITCHEN: '/cafe/table-orders/kitchen',
  DELIVERED: (orderId: string) => `/cafe/table-orders/${id(orderId)}/delivered`,
  PRINT: (orderId: string, bill: boolean, reprint?: boolean) =>
    `/cafe/table-orders/${id(orderId)}/print?${printQuery(bill, reprint)}`,
  PRINT_PARTS: (orderId: string, bill: boolean, reprint?: boolean) =>
    `/cafe/table-orders/${id(orderId)}/print-parts?${printQuery(bill, reprint)}`,
  GROUPS: '/cafe/table-groups',
  MERGE: (groupId: string) => `/cafe/table-groups/${id(groupId)}/merge`,
  CLOSE: (groupId: string) => `/cafe/table-groups/${id(groupId)}/close`,
  CAPTAIN: (groupId: string) => `/cafe/table-groups/${id(groupId)}/captain`,
  /** The captain picker: employees and logins, and the shop's recent captains (cafe-dine-in-ux I6). */
  CAPTAIN_CHOICES: '/cafe/captain-choices',
  MOVE_TABLE: (groupId: string) => `/cafe/table-groups/${id(groupId)}/table`,
  /** POST: the guest's food is served; DELETE: "Not served yet" (cafe-dine-in-ux F3). */
  SERVED: (groupId: string) => `/cafe/table-groups/${id(groupId)}/served`,
} as const;

/** The target goes in the body or the query, never the path: it contains `: @ =`. */
export const CAFE_RECIPE_ENDPOINTS = {
  RECIPES: '/cafe/recipes',
  SUGGESTIONS: '/cafe/recipes/suggestions',
  SUGGESTION_ACCEPT: '/cafe/recipes/suggestions/accept',
  SUGGESTION_IGNORE: '/cafe/recipes/suggestions/ignore',
} as const;

export const CAFE_STOCK_ENDPOINTS = {
  WASTE: '/cafe/waste',
  COUNTS: '/cafe/counts',
  COUNT_SHEET: '/cafe/counts/sheet',
  COUNT_REPORT: '/cafe/counts/report',
} as const;
