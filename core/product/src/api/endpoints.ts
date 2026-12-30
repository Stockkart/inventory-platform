/** Inventory REST paths. */
export const INVENTORY_ENDPOINTS = {
  BASE: '/inventory',
  BULK: '/inventory/bulk',
  PARSE_INVOICE: '/inventory/parse-invoice',
  PARSE_STOCK_SHEET: '/inventory/parse-stock-sheet',
  SEARCH: '/inventory/search',
  SEARCH_FIELDS: '/inventory/search/fields',
  SEARCH_VALUES: '/inventory/search/values',
  EXPIRY_BUCKETS: '/inventory/expiry-buckets',
  BY_IDS: '/inventory/by-ids',
  LOTS: '/inventory/lots',
  LOW_STOCK: '/inventory/low-stock',
  PURCHASE_SUGGESTIONS: '/inventory/purchase-suggestions',
  PACKAGING_UNITS: '/inventory/packaging-units',
  BY_ID: (id: string) => `/inventory/${id}`,
} as const;

/** Catalog product paths (shop-scoped identity for registration prefill). */
export const PRODUCT_ENDPOINTS = {
  SUGGEST: '/products/suggest',
  BY_BARCODE: '/products/by-barcode',
  BY_ID: (id: string) => `/products/${id}`,
  LAST_INVENTORY: (id: string) => `/products/${id}/last-inventory`,
  /** Served by taxation; the table lives beside the GSTR HSN descriptions. */
  HSN_GST_RATES: '/taxation/hsn-gst-rates',
} as const;

/** Shop barcode generate / pool / label paths. */
export const BARCODE_ENDPOINTS = {
  BASE: '/barcodes',
  GENERATE: '/barcodes/generate',
  LABELS: '/barcodes/labels',
  ATTACH: (code: string) => `/barcodes/${encodeURIComponent(code)}/attach`,
  DELETE: '/barcodes/delete',
  DELETE_REQUESTS: '/barcodes/delete-requests',
  REJECT_DELETE_REQUESTS: '/barcodes/delete-requests/reject',
} as const;
/** Shop barcode label layout (active-shop scoped) paths. */
export const BARCODE_LABEL_LAYOUT_ENDPOINTS = {
  BASE: '/shops/active-shop/barcode-label-layout',
  FIELD_CATALOG: '/shops/active-shop/barcode-label-layout/field-catalog',
  DEFAULTS: '/shops/active-shop/barcode-label-layout/defaults',
  PREVIEW: '/shops/active-shop/barcode-label-layout/preview',
} as const;

/** Shop product card layouts (active-shop scoped) paths. */
export const CARD_LAYOUT_ENDPOINTS = {
  BASE: '/shops/active-shop/card-layouts',
  FIELD_CATALOG: '/shops/active-shop/card-layouts/field-catalog',
  SURFACE: (surfaceId: string) =>
    `/shops/active-shop/card-layouts/${encodeURIComponent(surfaceId)}`,
  DEFAULTS: (surfaceId: string) =>
    `/shops/active-shop/card-layouts/${encodeURIComponent(surfaceId)}/defaults`,
} as const;

/** Shop data grid column layouts (active-shop scoped) paths. */
export const GRID_LAYOUT_ENDPOINTS = {
  GRID: (gridId: string) => `/shops/active-shop/grid-layouts/${encodeURIComponent(gridId)}`,
} as const;

/** Invoice / credit-note printer layout for PDF generation. */
export type PrinterType = 'NORMAL' | 'DOT_MATRIX' | 'THERMAL_3INCH';

/** Vendor purchase invoice paths. */
export const VENDOR_PURCHASE_INVOICES_ENDPOINTS = {
  BASE: '/vendor-purchase-invoices',
  BY_ID: (id: string) => `/vendor-purchase-invoices/${id}`,
  PREVIEW_TOTALS: '/vendor-purchase-invoices/preview-totals',
  AMEND_PREVIEW: (id: string) => `/vendor-purchase-invoices/${id}/amend-preview`,
} as const;

/** Vendor purchase return paths. */
export const VENDOR_PURCHASE_RETURNS_ENDPOINTS = {
  BASE: '/vendor-purchase-returns',
  PDF: (returnId: string, printerType?: PrinterType) =>
    printerType != null
      ? `/vendor-purchase-returns/${returnId}/pdf?printerType=${printerType}`
      : `/vendor-purchase-returns/${returnId}/pdf`,
  DOT_MATRIX: (returnId: string) => `/vendor-purchase-returns/${returnId}/dot-matrix`,
} as const;

/** Inventory correction paths. */
export const INVENTORY_CORRECTIONS_ENDPOINTS = {
  BASE: '/inventory-corrections',
  BY_ID: (id: string) => `/inventory-corrections/${id}`,
  APPROVE_LINE: (id: string, lineId: string) =>
    `/inventory-corrections/${id}/lines/${lineId}/approve`,
  REJECT_LINE: (id: string, lineId: string) =>
    `/inventory-corrections/${id}/lines/${lineId}/reject`,
} as const;

/** Cart / quotation paths. */
export const CART_ENDPOINTS = {
  BASE: '/cart',
  ADD: '/cart/upsert',
  STATUS: '/cart/status',
  CASH_CHANGE: '/cart/cash-change',
  CHARGES: '/cart/charges',
  QUOTATIONS: '/cart/quotations',
  QUOTATION_BY_ID: (purchaseId: string) => `/cart/quotations/${purchaseId}`,
  /** Cafe: the kitchen note of one line. */
  LINE_NOTE: (purchaseId: string) => `/cafe/purchases/${purchaseId}/line-note`,
} as const;

/** The part of the cafe's table API that checkout needs; the cafe plugin owns the screens. */
export const TABLE_FOOD_ENDPOINTS = {
  BOARD: '/cafe/tables/board',
  KITCHEN: '/cafe/table-orders/kitchen',
  DELIVERED: (orderId: string) => `/cafe/table-orders/${encodeURIComponent(orderId)}/delivered`,
} as const;

/** Estimate / quotation document paths (printable quotes → convert to invoice). */
export const ESTIMATE_ENDPOINTS = {
  BASE: '/estimates',
  BY_ID: (purchaseId: string) => `/estimates/${purchaseId}`,
  LOCK: (purchaseId: string) => `/estimates/${purchaseId}/lock`,
  CONVERT: (purchaseId: string) => `/estimates/${purchaseId}/convert`,
} as const;

/** Product-entry (stock-in) estimate drafts. */
export const STOCK_ENTRY_ESTIMATE_ENDPOINTS = {
  BASE: '/stock-entry-estimates',
  BY_ID: (id: string) => `/stock-entry-estimates/${id}`,
  LOCK: (id: string) => `/stock-entry-estimates/${id}/lock`,
  MARK_CONVERTED: (id: string) => `/stock-entry-estimates/${id}/mark-converted`,
} as const;

/** Checkout paths. */
export const CHECKOUT_ENDPOINTS = {
  BASE: '/checkout',
} as const;

/** Shop menu & sell catalog paths. */
export const SHOP_SELL_ENDPOINTS = {
  ME_MENU: '/shops/me/menu',
  ME_MENU_PHOTOS: '/shops/me/menu/photos',
  ME_MENU_AVAILABILITY: '/shops/me/menu/availability',
  ME_SELL_CATALOG: '/shops/me/sell-catalog',
} as const;

/** Invoice PDF paths. */
export const INVOICE_ENDPOINTS = {
  PDF: (purchaseId: string, printerType?: PrinterType) =>
    printerType != null
      ? `/invoices/${purchaseId}/pdf?printerType=${printerType}`
      : `/invoices/${purchaseId}/pdf`,
  DOT_MATRIX: (purchaseId: string) => `/invoices/${purchaseId}/dot-matrix`,
} as const;

/** Dot matrix print jobs and the local print bridge. */
export const PRINT_ENDPOINTS = {
  BRIDGE_CONNECTION: '/print-bridge/connection',
  BRIDGE_STATUS: '/print-bridge/status',
  JOBS: '/print-jobs',
  OUTCOME: '/print-jobs/outcome',
} as const;

/** Purchase history paths. */
export const PURCHASE_ENDPOINTS = {
  BASE: '/purchases',
  SEARCH: '/purchases/search',
  CUSTOMER_PRODUCT_HISTORY: '/purchases/customer-product-history',
} as const;

/** Refund paths. */
export const REFUND_ENDPOINTS = {
  BASE: '/refund',
  PDF: (refundId: string, printerType?: PrinterType) =>
    printerType != null
      ? `/refund/${refundId}/pdf?printerType=${printerType}`
      : `/refund/${refundId}/pdf`,
  DOT_MATRIX: (refundId: string) => `/refund/${refundId}/dot-matrix`,
} as const;

/** QR upload pairing paths. */
export const UPLOAD_ENDPOINTS = {
  CREATE_TOKEN: '/session/create-upload-token',
  VALIDATE_TOKEN: (token: string) => `/m/upload/validate?token=${token}`,
  UPLOAD_IMAGE: (token: string) => `/m/upload?token=${token}`,
  STATUS: (token: string) => `/upload/status?token=${token}`,
  PARSED_ITEMS: (token: string) => `/upload/parsed-items?token=${token}`,
} as const;

/** Shop rate rules (active-shop scoped) paths. */
export const RATE_RULES_ENDPOINTS = {
  BASE: '/shops/active-shop/rate-rules',
  PREVIEW: '/shops/active-shop/rate-rules/preview',
} as const;

/**
 * Phone used as the barcode scanner of Scan & Sell. Computer paths sit under the API base;
 * phone paths under the mobile base (`/m/**`, no login).
 */
export const PHONE_SCANNER_ENDPOINTS = {
  SESSIONS: '/phone-scanner/sessions',
  PAIRING: (sessionId: string) =>
    `/phone-scanner/sessions/${encodeURIComponent(sessionId)}/pairing`,
  SCANS: (sessionId: string) => `/phone-scanner/sessions/${encodeURIComponent(sessionId)}/scans`,
  SESSION: (sessionId: string) => `/phone-scanner/sessions/${encodeURIComponent(sessionId)}`,
  CLAIM: '/m/scan/claim',
  SCAN: '/m/scan/scans',
  STATUS: '/m/scan/status',
} as const;
