import type { PurchaseTaxTreatment } from '@inventory-platform/user/types';
import type {
  PaymentMethod,
  CustomReminderInput,
  PricingRate,
  PageMeta,
} from '@inventory-platform/contracts';

// Inventory types
export type ItemType = 'NORMAL' | 'COSTLY' | 'DEGREE';
export type DiscountApplicable = 'DISCOUNT' | 'SCHEME' | 'DISCOUNT_AND_SCHEME';

export type SchemeType = 'FIXED_UNITS' | 'PERCENTAGE';
/** Purchase registration: free units on top of billable count (UI; persisted as FIXED_UNITS + ratio). */
export type PurchaseSchemeInputType = SchemeType | 'FREE_QUANTITY';
export type BillingMode = 'REGULAR' | 'BASIC';

/** SALE cart/invoice vs ESTIMATE quote document. Orthogonal to BillingMode. */
export type DocumentType = 'SALE' | 'ESTIMATE';

export type EstimateState = 'OPEN' | 'LOCKED' | 'CONVERTED' | 'DISCARDED';

/** Lot sell-path policy: estimate-only lots cannot complete as tax invoices. */
export type InventorySellRestriction = 'ANY' | 'ESTIMATE_ONLY';

/** Product-entry (stock-in) estimate lifecycle. */
export type StockEntryEstimateState = 'OPEN' | 'LOCKED' | 'CONVERTED' | 'DISCARDED';

export interface StockEntryEstimateLine {
  productId?: string | null;
  barcode?: string | null;
  name?: string | null;
  description?: string | null;
  companyName?: string | null;
  maximumRetailPrice?: number | null;
  costPrice?: number | null;
  priceToRetail?: number | null;
  sellingPrice?: number | null;
  rates?: PricingRate[] | null;
  defaultRate?: string | null;
  saleAdditionalDiscount?: number | null;
  businessType?: string | null;
  location?: string | null;
  itemType?: ItemType | null;
  itemTypeDegree?: number | null;
  discountApplicable?: DiscountApplicable | null;
  purchaseDate?: string | null;
  count?: number | null;
  baseUnit?: string | null;
  unitsPerPack?: number | null;
  unitConversions?: UnitConversion | null;
  thresholdCount?: number | null;
  expiryDate?: string | null;
  hsn?: string | null;
  batchNo?: string | null;
  billingMode?: BillingMode | null;
  schemeType?: SchemeType | null;
  scheme?: number | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemePercentage?: number | null;
  purchaseSchemeType?: SchemeType | null;
  purchaseSchemePayFor?: number | null;
  purchaseSchemeFree?: number | null;
  purchaseSchemePercentage?: number | null;
  purchaseAdditionalDiscount?: number | null;
  sgst?: string | null;
  cgst?: string | null;
  verticalFields?: Record<string, unknown> | null;
  inventoryId?: string | null;
}

export interface UpsertStockEntryEstimateDto {
  vendorId?: string | null;
  vendorInvoiceNo?: string | null;
  vendorInvoiceDate?: string | null;
  lineSubTotal?: number | null;
  taxTotal?: number | null;
  shippingCharge?: number | null;
  otherCharges?: number | null;
  overallDiscount?: number | null;
  roundOff?: number | null;
  invoiceTotal?: number | null;
  paymentMethod?: string | null;
  cashAmount?: number | null;
  onlineAmount?: number | null;
  creditAmount?: number | null;
  paidAmount?: number | null;
  lines?: StockEntryEstimateLine[] | null;
}

export interface StockEntryEstimateResponse {
  id: string;
  estimateNo?: string | null;
  state: StockEntryEstimateState;
  vendorId?: string | null;
  vendorInvoiceNo?: string | null;
  vendorInvoiceDate?: string | null;
  lineSubTotal?: number | null;
  taxTotal?: number | null;
  shippingCharge?: number | null;
  otherCharges?: number | null;
  overallDiscount?: number | null;
  roundOff?: number | null;
  invoiceTotal?: number | null;
  paymentMethod?: string | null;
  cashAmount?: number | null;
  onlineAmount?: number | null;
  creditAmount?: number | null;
  paidAmount?: number | null;
  lines?: StockEntryEstimateLine[] | null;
  vendorPurchaseInvoiceId?: string | null;
  convertedToVendorPurchaseInvoiceId?: string | null;
  lockedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface StockEntryEstimateSummary {
  id: string;
  estimateNo?: string | null;
  state: StockEntryEstimateState;
  vendorId?: string | null;
  vendorInvoiceNo?: string | null;
  itemCount: number;
  invoiceTotal?: number | null;
  updatedAt?: string | null;
  createdAt?: string | null;
  /** Lines carry HSN / CGST / SGST; Lock freezes instead of creating stock. */
  taxable?: boolean;
  /** LOCKED with no stock yet — convert in Product Entry to register it. */
  awaitingConversion?: boolean;
}

export interface StockEntryEstimateListResponse {
  estimates: StockEntryEstimateSummary[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface UnitConversion {
  unit: string;
  factor: number;
}

export interface AvailableUnit {
  unit: string;
  baseUnit: boolean;
}

/** GST UQC sell behaviour (from GET /inventory/packaging-units). */
export type SellUnitRule = 'FRACTIONAL_BASE' | 'PACK_ONLY';

export interface PackagingUnit {
  uqc: string;
  label: string;
  category: string;
  sellUnitRule: SellUnitRule;
  defaultPackUqc: string | null;
  allowsUnitsPerPack: boolean;
  registrationHint: string;
  sellHint: string;
}

/** Shop-scoped catalog identity returned by product suggest / get-by-id (prefill source). */
export interface ProductSuggestion {
  id: string;
  barcode?: string | null;
  name: string;
  description?: string | null;
  companyName?: string | null;
  businessType?: string | null;
  itemType?: ItemType | null;
  itemTypeDegree?: number | null;
  baseUnit?: string | null;
  unitConversions?: UnitConversion | null;
  hsn?: string | null;
}

export interface CreateInventoryDto {
  /** Existing catalog product selected in the UI; server reuses or forks on identity edits. */
  productId?: string;
  barcode?: string;
  name: string;
  companyName: string;
  price: number;
  maximumRetailPrice: number;
  costPrice: number;
  priceToRetail: number;
  /** Reference sell price for resale ingredients (cafe simple pricing). */
  sellingPrice?: number;
  businessType: string;
  location: string;
  count: number;
  /** Optional; medical stores expiry in verticalFields when schema uses extension storage. */
  expiryDate?: string;
  description?: string;
  reminderAt?: string;
  customReminders?: CustomReminderInput[];
  vendorId?: string;
  lotId?: string;
  hsn?: string;
  sac?: string;
  batchNo?: string;
  /** @deprecated Prefer schemePayFor + schemeFree for FIXED_UNITS. */
  scheme?: number | null;
  /** When schemeType FIXED_UNITS: pay for this many (e.g. 10). Quantity in payload = count only. */
  schemePayFor?: number | null;
  /** When schemeType FIXED_UNITS: free units per batch (e.g. 2). "schemeFree free on schemePayFor". */
  schemeFree?: number | null;
  schemeType?: SchemeType;
  schemePercentage?: number | null;
  saleAdditionalDiscount?: number | null;
  itemType?: ItemType;
  itemTypeDegree?: number;
  discountApplicable?: DiscountApplicable;
  billingMode?: BillingMode;
  purchaseDate?: string;
  baseUnit?: string;
  /** Base units per pack (e.g. 50 tablets, 100 ML). Server builds unitConversions. */
  unitsPerPack?: number | null;
  unitConversions?: UnitConversion | null;
}

export interface InventoryResponse {
  id: string;
  lotId: string | null;
  barcode: string;
  reminderCreated: boolean;
  billingMode?: BillingMode;
}

export interface BulkCreateInventoryItem {
  /** Existing catalog product selected in the UI; server reuses or forks on identity edits. */
  productId?: string;
  barcode?: string;
  name: string;
  description?: string;
  companyName: string;
  maximumRetailPrice: number;
  costPrice: number;
  priceToRetail: number;
  sellingPrice?: number;
  businessType: string;
  location: string;
  count: number;
  thresholdCount?: number;
  /** Core expiry (omit when schema stores expiry in verticalFields). */
  expiryDate?: string;
  reminderAt?: string;
  customReminders?: CustomReminderInput[] | null;
  hsn?: string | null;
  sac?: string | null;
  batchNo?: string | null;
  scheme?: number | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemeType?: SchemeType;
  schemePercentage?: number | null;
  sgst?: string | null;
  cgst?: string | null;
  saleAdditionalDiscount?: number | null;
  /** Purchase scheme (from vendor) - for comparison at sale */
  purchaseSchemeType?: SchemeType | null;
  purchaseSchemePayFor?: number | null;
  purchaseSchemeFree?: number | null;
  purchaseSchemePercentage?: number | null;
  purchaseAdditionalDiscount?: number | null;
  itemType?: ItemType;
  itemTypeDegree?: number;
  discountApplicable?: DiscountApplicable;
  billingMode?: BillingMode;
  purchaseDate?: string;
  baseUnit?: string;
  unitsPerPack?: number | null;
  unitConversions?: UnitConversion | null;
  /** Optional. Array of custom rates { name, price }. */
  rates?: PricingRate[] | null;
  /** Optional. Must be empty/null or one of: rates[].name, "priceToRetail", "maximumRetailPrice", "costPrice". */
  defaultRate?: string | null;
  /** Extension vertical fields (sport, brand, model, storageTemp, …). */
  verticalFields?: Record<string, unknown> | null;
}

/** How a vendor's bill states tax; owned by the vendor (user domain), re-exported here. */
export type { PurchaseTaxTreatment } from '@inventory-platform/user/types';

/** Whether, and how, the supplier charged GST on a bill-level charge. */
export type ChargeGstMode = 'NONE' | 'ITEM_RATES' | 'FIXED' | 'OFF_INVOICE';

/** GST on shipping or other charges; ratePct only with FIXED. Null on old bills means none. */
export interface ChargeGst {
  mode: ChargeGstMode;
  ratePct?: number | null;
}

/** Where an applied charge GST choice came from. */
export type ChargeGstSource = 'STATED' | 'VENDOR' | 'NONE';

/** Optional vendor invoice header on bulk stock-in. Omit for legacy behavior. */

export interface VendorPurchaseInvoicePayload {
  invoiceNo: string;
  /**
   * Whether the line amounts on this bill already include GST.
   *
   * Omitted falls back to the vendor's default, and then to EXCLUSIVE.
   */
  taxTreatment?: PurchaseTaxTreatment | null;
  invoiceDate?: string | null;
  /** The operator has read the bill and confirms its tax treatment although the rows disagree. */
  confirmTaxTreatment?: boolean;
  /** The server's bill preview figures, sent so the bill stores them. */
  lineSubTotal?: number | null;
  taxTotal?: number | null;
  shippingCharge?: number | null;
  otherCharges?: number | null;
  /** GST on each charge; omitted means "as this vendor usually bills". */
  shippingGst?: ChargeGst | null;
  otherChargesGst?: ChargeGst | null;
  /** CASH or ONLINE: how a charge recorded only (not on the invoice) was paid. */
  offInvoiceChargesPaidBy?: 'CASH' | 'ONLINE' | null;
  /** Bill-level discount (₹), taken off the lines before tax. */
  overallDiscount?: number | null;
  roundOff?: number | null;
  invoiceTotal?: number | null;
  /**
   * Canonical PaymentMethod (one of the 6 values). For backward compatibility
   * this stays `string` on the wire — older callers may still send 'CASH' /
   * 'ONLINE' / 'CREDIT' with `paidAmount` only.
   */
  paymentMethod?: PaymentMethod | string | null;
  /** Amount paid in cash now (new split-aware field). */
  cashAmount?: number | null;
  /** Amount paid online now (new split-aware field). */
  onlineAmount?: number | null;
  /** Amount that posts to the vendor credit ledger (new split-aware field). */
  creditAmount?: number | null;
  /**
   * Legacy single "paid now" amount. Servers should prefer the explicit
   * cash/online/credit split when present; kept for back-compat.
   * @deprecated use `cashAmount`/`onlineAmount`/`creditAmount` instead.
   */
  paidAmount?: number | null;
}

export interface BulkCreateInventoryDto {
  vendorId: string;
  /** When set, persists invoice metadata and links created inventory rows. */
  vendorPurchaseInvoice?: VendorPurchaseInvoicePayload | null;
  items: BulkCreateInventoryItem[];
}

/** One GST rate an HSN may carry, already split into the CGST and SGST a stock-in row stores. */
export interface HsnGstRateOption {
  gstRate: number;
  cgst: number;
  sgst: number;
}

/** GET /taxation/hsn-gst-rates: the rates the rate notifications allow for an HSN. */
export interface HsnGstRates {
  hsn: string;
  /** The code that answered (the HSN or its six- or four-digit parent); null when not on file. */
  matchedHsn: string | null;
  rates: HsnGstRateOption[];
  /** The notification entries the rates come from. */
  ref: string | null;
  /**
   * Whether the code is exactly a 4, 6 or 8 digit entry of the official GST HSN list. The API
   * refuses to save a lot whose HSN is not (`HSN code <code> is not in the GST HSN list`).
   */
  known: boolean;
  /** The official description of exactly this code; null when the code is not in the list. */
  description: string | null;
}

/**
 * The stock-in screen as it stands, sent to POST /vendor-purchase-invoices/preview-totals. The
 * server works out tax and totals with the stock-in rules; the screen only shows them.
 */
export interface PurchaseTaxPreviewRequest {
  vendorId?: string | null;
  taxTreatment?: PurchaseTaxTreatment | null;
  items: BulkCreateInventoryItem[];
  shippingCharge?: number;
  otherCharges?: number;
  /** GST on each charge; omitted means "as this vendor usually bills". */
  shippingGst?: ChargeGst | null;
  otherChargesGst?: ChargeGst | null;
  /** CASH or ONLINE: how a charge recorded only (not on the invoice) was paid. */
  offInvoiceChargesPaidBy?: 'CASH' | 'ONLINE' | null;
  overallDiscount?: number;
  roundOff?: number;
}

export interface PurchaseTaxPreviewLine {
  taxable: number;
  ratePct: number;
  centralTax: number;
  stateTax: number;
  integratedTax: number;
  tax: number;
}

export interface PurchaseTaxPreviewResponse {
  taxTreatment: PurchaseTaxTreatment | null;
  /**
   * Where the treatment came from: STATED (chosen on the bill), LINES (cost at MRP is inclusive,
   * below MRP exclusive), VENDOR (its usual convention) or NONE.
   */
  taxTreatmentSource?: 'STATED' | 'LINES' | 'VENDOR' | 'NONE' | null;
  /** What cost against MRP says on the rows; null when they cannot decide. */
  taxTreatmentFromLines?: PurchaseTaxTreatment | null;
  /**
   * Set when the treatment applied contradicts the rows: the message to show. Stock-in refuses
   * such a bill unless confirmTaxTreatment is sent.
   */
  taxTreatmentConflict?: string | null;
  lineSubTotal: number;
  /** The items' GST plus the GST on shipping and other charges. */
  taxTotal: number;
  /** The GST on shipping and other charges, inside taxTotal. */
  chargesTax?: number | null;
  shippingTax?: number | null;
  otherChargesTax?: number | null;
  /** How each charge was taxed, and where that choice came from. */
  shippingGst?: ChargeGst | null;
  otherChargesGst?: ChargeGst | null;
  /** CASH or ONLINE: how a charge recorded only (not on the invoice) was paid. */
  offInvoiceChargesPaidBy?: 'CASH' | 'ONLINE' | null;
  shippingGstSource?: ChargeGstSource | null;
  otherChargesGstSource?: ChargeGstSource | null;
  /** Items only: taxable value plus tax, before header charges. */
  itemsTotal: number;
  /** Taxable value after the bill-level discount, plus tax, charges and round-off. */
  invoiceTotal: number;
  productCount: number;
  totalQuantity: number;
  lines: PurchaseTaxPreviewLine[];
}

export interface BulkCreateInventoryResponse {
  success?: boolean;
  lotId?: string | null;
  /** Backend may expose createdCount (alias) or totalCreated */
  createdCount?: number;
  totalCreated?: number;
  totalFailed?: number;
  /** Per-item errors when totalFailed &gt; 0 (product name + server message). */
  itemErrors?: string[] | null;
  vendorPurchaseInvoiceId?: string | null;
  /** Set when stock-in leaves payable due in credit ledger. */
  creditEntryId?: string | null;
  items: Array<{
    id: string;
    lotId?: string;
    barcode: string;
    reminderCreated: boolean;
  }>;
}

/** Parsed optional header from invoice OCR (all fields optional). */
export interface ParsedVendorInvoiceDto {
  invoiceNo?: string | null;
  invoiceDate?: string | null;
  lineSubTotal?: number | null;
  taxTotal?: number | null;
  shippingCharge?: number | null;
  otherCharges?: number | null;
  roundOff?: number | null;
  invoiceTotal?: number | null;
}

export interface VendorPurchaseInvoiceLineDto {
  lineIndex: number;
  name: string;
  barcode: string | null;
  count: number | null;
  costPrice: number | null;
  inventoryId: string | null;
}

export interface VendorPurchaseInvoiceSummary {
  id: string;
  vendorId: string;
  vendorName?: string | null;
  invoiceNo: string;
  invoiceDate: string | null;
  invoiceTotal: number | null;
  lineCount: number;
  createdAt: string | null;
  synthetic?: boolean | null;
  legacyLotId?: string | null;
}

export interface VendorPurchaseInvoiceDetail {
  id: string;
  vendorId: string;
  vendorName?: string | null;
  invoiceNo: string;
  invoiceDate: string | null;
  lineSubTotal: number | null;
  taxTotal: number | null;
  shippingCharge: number | null;
  otherCharges: number | null;
  overallDiscount: number | null;
  roundOff: number | null;
  invoiceTotal: number | null;
  createdAt: string | null;
  synthetic?: boolean | null;
  legacyLotId?: string | null;
  lines: VendorPurchaseInvoiceLineDto[];

  taxTreatment?: PurchaseTaxTreatment | null;
  /** How each charge was taxed; null on bills recorded before the choice existed (no GST). */
  shippingGst?: ChargeGst | null;
  otherChargesGst?: ChargeGst | null;
  /** CASH or ONLINE: how a charge recorded only (not on the invoice) was paid. */
  offInvoiceChargesPaidBy?: 'CASH' | 'ONLINE' | null;
  /** The GST on shipping and other charges, inside taxTotal. */
  chargesTax?: number | null;

  /** Set once the header has been corrected against the paper bill. */
  amendedAt?: string | null;
  amendedByUserId?: string | null;
  amendmentReason?: string | null;
  /** The header as it stood before the last correction. */
  previousHeader?: InvoiceHeaderFigures | null;
}

/** A purchase invoice's header figures at one point in time. */
export interface InvoiceHeaderFigures {
  lineSubTotal: number | null;
  taxTotal: number | null;
  shippingCharge: number | null;
  otherCharges: number | null;
  overallDiscount: number | null;
  roundOff: number | null;
  invoiceTotal: number | null;
  taxTreatment: PurchaseTaxTreatment | null;
  shippingGst?: ChargeGst | null;
  otherChargesGst?: ChargeGst | null;
  /** CASH or ONLINE: how a charge recorded only (not on the invoice) was paid. */
  offInvoiceChargesPaidBy?: 'CASH' | 'ONLINE' | null;
  chargesTax?: number | null;
}

/** POST /vendor-purchase-invoices/{id}/amend-preview: a correction worked out, not saved. */
export interface AmendInvoicePreview {
  saved: InvoiceHeaderFigures;
  corrected: InvoiceHeaderFigures;
  /** Names of the figures that move, e.g. 'taxTreatment', 'taxTotal'. */
  changedFields: string[];
  /** True when saving would reverse the journal entry and post a corrected one. */
  journalReposted: boolean;
}

/**
 * Corrections to a purchase invoice header, keyed from the paper bill.
 *
 * Every field is optional -- an omitted one is left as it stands. The subtotal, tax and invoice
 * total are worked out by the server from the lines. The reason is required.
 */
export interface AmendVendorPurchaseInvoicePayload {
  shippingCharge?: number | null;
  otherCharges?: number | null;
  overallDiscount?: number | null;
  roundOff?: number | null;
  taxTreatment?: PurchaseTaxTreatment | null;
  shippingGst?: ChargeGst | null;
  otherChargesGst?: ChargeGst | null;
  /** CASH or ONLINE: how a charge recorded only (not on the invoice) was paid. */
  offInvoiceChargesPaidBy?: 'CASH' | 'ONLINE' | null;
  reason: string;
}

export interface VendorPurchaseInvoiceListResponse {
  invoices: VendorPurchaseInvoiceSummary[];
  page: {
    page: number;
    size: number;
    totalItems: number;
    totalPages: number;
  };
}

/** Return stock against a vendor purchase invoice (base units — same as inventory currentBaseCount). */
export interface VendorPurchaseReturnItemPayload {
  inventoryId: string;
  baseQuantityReturned: number;
}

export interface VendorPurchaseReturnPayload {
  vendorPurchaseInvoiceId: string;
  items: VendorPurchaseReturnItemPayload[];
  reason?: string | null;
  paymentMethod: PaymentMethod | string;
  cashAmount?: number;
  onlineAmount?: number;
  creditAmount?: number;
}

export interface VendorPurchaseReturnResult {
  returnId: string;
  supplierCreditNoteNo: string;
  vendorPurchaseInvoiceId: string;
  returnAmount: number;
  totalLinesReturned: number;
  createdAt: string;
}

/** One inventory line on a supplier return record (history). */
export interface VendorPurchaseReturnLineSummary {
  inventoryId: string | null;
  productName: string | null;
  barcode: string | null;
  /** Quantity in shelf / invoice (sell) units — preferred for display. */
  displayQuantityReturned?: number | null;
  /** Smallest-stock-unit qty when auditing (optional). */
  baseQuantityReturned?: number | null;
  taxableValue: number | null;
  centralGstAmount: number | null;
  stateGstAmount: number | null;
  lineNoteValue: number | null;
}

/** One row from GET /vendor-purchase-returns (supplier return history). */
export interface VendorPurchaseReturnSummary {
  returnId: string;
  supplierCreditNoteNo: string;
  vendorPurchaseInvoiceId: string;
  invoiceNo: string | null;
  vendorName: string | null;
  returnAmount: number;
  totalLinesReturned: number;
  /** Per-line quantities and tax (empty when legacy records had no persisted lines). */
  lines?: VendorPurchaseReturnLineSummary[];
  reason: string | null;
  createdAt: string;
}

export interface GetVendorPurchaseReturnsParams {
  page?: number;
  limit?: number;
  /** Exact purchase invoice number on the vendor bill */
  invoiceNo?: string;
}

export interface VendorPurchaseReturnListDto {
  returns: VendorPurchaseReturnSummary[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type InventoryCorrectionStatus = 'PENDING' | 'PARTIALLY_APPROVED' | 'APPLIED' | 'REJECTED';

export type InventoryCorrectionLineStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface InventoryCorrectionLineRequest {
  inventoryId: string;
  requestedCurrentCount: number;
}

export interface CreateInventoryCorrectionRequest {
  vendorPurchaseInvoiceId?: string | null;
  invoiceNo?: string | null;
  vendorId?: string | null;
  vendorName?: string | null;
  note?: string | null;
  lines: InventoryCorrectionLineRequest[];
}

export interface InventoryCorrectionLine {
  lineId: string;
  inventoryId: string;
  productName: string | null;
  previousCurrentCount: number | null;
  previousCurrentBaseCount: number | null;
  requestedCurrentCount: number;
  requestedCurrentBaseCount: number | null;
  status: InventoryCorrectionLineStatus;
  processedAt: string | null;
  processedByUserId: string | null;
  rejectionReason: string | null;
}

export interface InventoryCorrection {
  id: string;
  vendorPurchaseInvoiceId: string | null;
  invoiceNo: string | null;
  vendorId: string | null;
  vendorName: string | null;
  status: InventoryCorrectionStatus;
  note: string | null;
  createdAt: string;
  createdByUserId: string | null;
  updatedAt: string | null;
  lines: InventoryCorrectionLine[];
}

export interface InventoryCorrectionListResponse {
  corrections: InventoryCorrection[];
  page: {
    page: number;
    size: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface ParseInvoiceItem {
  barcode: string;
  name: string;
  description?: string | null;
  companyName?: string | null;
  maximumRetailPrice: number;
  costPrice?: number | null;
  priceToRetail: number;
  businessType: string;
  location?: string | null;
  count?: number | null;
  thresholdCount?: number | null;
  expiryDate?: string | null;
  reminderAt?: string | null;
  customReminders?: CustomReminderInput[] | null;
  hsn?: string | null;
  sac?: string | null;
  batchNo?: string | null;
  scheme?: number | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemeType?: SchemeType;
  schemePercentage?: number | null;
  purchaseSchemeType?: SchemeType | null;
  purchaseSchemePayFor?: number | null;
  purchaseSchemeFree?: number | null;
  purchaseSchemePercentage?: number | null;
  purchaseAdditionalDiscount?: number | null;
  sgst?: string | null;
  cgst?: string | null;
  saleAdditionalDiscount?: number | null;
  itemType?: ItemType;
  itemTypeDegree?: number;
  discountApplicable?: DiscountApplicable;
  billingMode?: BillingMode;
  purchaseDate?: string | null;
  baseUnit?: string | null;
  unitsPerPack?: number | null;
  unitConversions?: UnitConversion | null;
  rates?: PricingRate[] | null;
  defaultRate?: string | null;
}

export interface ParseInvoiceResponse {
  items: ParseInvoiceItem[];
  totalItems: number;
  vendorPurchaseInvoice?: ParsedVendorInvoiceDto | null;
}

export interface InventoryItem {
  id: string;
  lotId: string;
  barcode: string | null;
  name: string | null;
  description: string | null;
  companyName: string | null;
  maximumRetailPrice: number;
  costPrice: number;
  /** Landed cost per unit: costPrice after purchase scheme and additional discount. */
  effectiveCostPrice?: number | null;
  /** This lot's share of its purchase bill's delivery charge, GST included; null = none. */
  deliveryCharge?: number | null;
  priceToRetail: number;
  receivedCount: number;
  soldCount: number;
  thresholdCount?: number;
  currentCount: number;
  /** Physical stock minus open sale quotation reservations (shop-wide). */
  availableCount?: number | null;
  availableBaseCount?: number | null;
  location: string;
  /** Optional; medical expiry often lives in verticalFields instead of core. */
  expiryDate?: string;
  shopId: string;
  vendorId?: string | null;
  vendorPurchaseInvoiceId?: string | null;
  hsn?: string | null;
  sac?: string | null;
  batchNo?: string | null;
  scheme?: number | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemeType?: SchemeType;
  schemePercentage?: number | null;
  sgst?: string | null;
  cgst?: string | null;
  saleAdditionalDiscount?: number | null;
  createdAt?: string;
  itemType?: ItemType;
  itemTypeDegree?: number;
  discountApplicable?: DiscountApplicable;
  billingMode?: BillingMode;
  /** When ESTIMATE_ONLY, lot may only be sold on sell-estimate documents. */
  sellRestriction?: InventorySellRestriction | null;
  purchaseDate?: string;
  baseUnit?: string | null;
  uqc?: string | null;
  unitConversions?: UnitConversion | null;
  unitsPerPack?: number | null;
  packUnitUqc?: string | null;
  sellUnitRule?: SellUnitRule | null;
  availableUnits?: AvailableUnit[] | null;
  receivedBaseCount?: number | null;
  soldBaseCount?: number | null;
  currentBaseCount?: number | null;
  /** Pricing document ID; null for legacy inventories without pricing */
  pricingId?: string | null;
  rates?: PricingRate[] | null;
  defaultRate?: string | null;
  /** Effective selling price (based on defaultRate); use for display and cart. Falls back to priceToRetail. */
  sellingPrice?: number | null;
  /** From registration (cart only): additional discount % - read-only at sale */
  purchaseAdditionalDiscount?: number | null;
  /** From registration (cart only): scheme - read-only at sale */
  purchaseSchemeType?: SchemeType | null;
  purchaseSchemePayFor?: number | null;
  purchaseSchemeFree?: number | null;
  purchaseSchemePercentage?: number | null;
  /** Extension vertical fields merged from inventory_ext_* (batchNo, expiryDate, sport, …). */
  verticalFields?: Record<string, unknown> | null;
}

/** Partial update - only non-null fields are updated. Omitted fields keep current values. */
export interface UpdateInventoryRequest {
  barcode?: string | null;
  name?: string | null;
  description?: string | null;
  companyName?: string | null;
  businessType?: string | null;
  location?: string | null;
  maximumRetailPrice?: number | null;
  costPrice?: number | null;
  priceToRetail?: number | null;
  rates?: PricingRate[] | null;
  defaultRate?: string | null;
  saleAdditionalDiscount?: number | null;
  /** Purchase add. discount % from vendor */
  purchaseAdditionalDiscount?: number | null;
  /** Purchase scheme from vendor */
  purchaseSchemeType?: SchemeType | null;
  purchaseSchemePayFor?: number | null;
  purchaseSchemeFree?: number | null;
  purchaseSchemePercentage?: number | null;
  sgst?: string | null;
  cgst?: string | null;
  expiryDate?: string | null;
  hsn?: string | null;
  batchNo?: string | null;
  vendorId?: string | null;
  thresholdCount?: number | null;
  billingMode?: BillingMode | null;
  itemType?: ItemType | null;
  itemTypeDegree?: number | null;
  discountApplicable?: DiscountApplicable | null;
  purchaseDate?: string | null;
  schemeType?: SchemeType | null;
  scheme?: number | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemePercentage?: number | null;
  baseUnit?: string | null;
  unitConversions?: UnitConversion | null;
  /** Extension vertical fields (batchNo, expiryDate, sport, …). */
  verticalFields?: Record<string, unknown> | null;
  /**
   * Fields to empty. A null field means "keep it" to the API, so clearing needs the name:
   * barcode, description, companyName, location, hsn, discountApplicable, thresholdCount,
   * saleAdditionalDiscount, purchaseAdditionalDiscount, saleScheme, purchaseScheme.
   */
  clearFields?: string[] | null;
}

export interface InventoryListResponse {
  data: InventoryItem[];
  meta: unknown | null;
  page?: {
    page: number;
    size: number;
    totalItems: number;
    totalPages: number;
  } | null;
}

export interface InventoryExpiryBuckets {
  expired: number;
  expiringWithin7Days: number;
  expiringWithinSoonDays: number;
  expiringSoonTotal: number;
  totalWithExpiry: number;
  expiringSoonDays: number;
}

export interface InventorySearchParams {
  /** Single search box: name, barcode, batch 123, etc. */
  q?: string;
  sort?: string;
  limit?: number;
  /** 0-based page index (used with limit for offset pagination). */
  page?: number;
  /** Extension field filters, e.g. sellDirect=true */
  filters?: Record<string, string>;
  /**
   * Sold-out lots are returned unless this is false. Selling screens pass false; stock
   * correction and pricing screens need the sold-out lots and leave it alone.
   */
  includeZeroStock?: boolean;
}

export interface PaginationInventoryResponse {
  data: InventoryItem[];
  meta: unknown | null;
  page: PageMeta;
}

// Lot types
export interface Lot {
  lotId: string;
  productCount: number;
  createdAt: string;
  lastUpdated: string;
  firstProductName: string;
  /** Pricing document ID; null for legacy lots without pricing */
  pricingId?: string | null;
}

export interface LotsListResponse {
  data: Lot[];
  meta: unknown | null;
  page: PageMeta;
}

// Checkout types
export interface CheckoutItem {
  /** Canonical line ref, e.g. {@code inventory:lotId} or {@code menu:itemId}. */
  sellableRef?: string;
  /** @deprecated use {@code sellableRef} with {@code inventory:…} prefix */
  id?: string;
  /** @deprecated use {@code sellableRef} with {@code menu:…} prefix */
  menuItemId?: string;
  /** The line to change, when the bill holds one dish or lot on several. */
  lineRef?: string;
  unit?: string;
  /**
   * Rate to bill the line at: a batch rate's name, or a system option (`priceToRetail`,
   * `maximumRetailPrice`, `costPrice`), which puts that batch field on the line with the batch's
   * own sale disc and scheme. Not combinable with a unit change or a quantity decrease.
   */
  rateName?: string;
  quantity?: number;
  baseQuantity?: number;
  /**
   * Cafe only: preparation instruction printed on the kitchen ticket, e.g. `no onion`.
   *
   * It rides the add that *creates* the line. The cart merges by `sellableRef` and a merge
   * keeps the existing line's note, so re-sending a note for a line that is already in the
   * cart is a no-op on the server — the line has to be replaced for a new note to land.
   */
  note?: string | null;
  priceToRetail?: number;
  saleAdditionalDiscount?: number | null;
  // Scheme can be represented either as fixed units or percentage
  schemeType?: SchemeType | null;
  schemePercentage?: number | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
}

export interface CreateCheckoutDto {
  businessType: string;
  paymentMethod: PaymentMethod | string;
  /** Amount paid in cash now (new split-aware field). */
  cashAmount?: number;
  /** Amount paid online now (new split-aware field). */
  onlineAmount?: number;
  /** Amount that posts to the customer credit ledger (new split-aware field). */
  creditAmount?: number;
  items: CheckoutItem[];
}

/**
 * An extra chosen on a cafe line (Thin crust, Paneer), frozen at sale by the API with its names
 * and price. The price is already inside the line's amount; nothing here adds it again.
 */
export interface SaleLineExtra {
  groupId?: string | null;
  groupName?: string | null;
  optionId?: string | null;
  name: string;
  price?: number | null;
}

export interface CheckoutItemResponse {
  sellableRef?: string | null;
  /** This line's own ref; two lines of one dish (separate QR orders) differ only by it. */
  lineRef?: string | null;
  stockRef?: string | null;
  /** Derived from {@link sellableRef} / {@link stockRef} for legacy clients. */
  inventoryId?: string | null;
  /** Derived from {@link sellableRef} for legacy clients. */
  menuItemId?: string | null;
  sellMode?: 'menu' | 'direct' | 'sku' | null;
  /** Present when cart/checkout returns it; used to fetch full pricing/rates. */
  pricingId?: string | null;
  name: string;
  quantity: number;
  saleUnit?: string | null;
  baseUnit?: string | null;
  packUnitUqc?: string | null;
  baseQuantity?: number | null;
  unitFactor?: number | null;
  availableUnits?: AvailableUnit[] | null;
  maximumRetailPrice: number;
  priceToRetail: number;
  discount: number;
  saleAdditionalDiscount?: number | null;
  totalAmount: number;
  sgst?: string | null;
  cgst?: string | null;
  schemeType?: SchemeType | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemePercentage?: number | null;
  costPrice?: number | null;
  costTotal?: number | null;
  profit?: number | null;
  marginPercent?: number | null;
  billingMode?: BillingMode;
  /**
   * Cafe only: how much of {@link baseQuantity} the kitchen has already been sent.
   * A line is fully sent when `baseQuantity === kotSentQuantity`; absent on
   * verticals that never punch.
   */
  kotSentQuantity?: number | null;
  /** Cafe only: kitchen station frozen onto the line at add time (e.g. `KITCHEN`, `BAR`). */
  department?: string | null;
  /** Cafe only: preparation instruction printed on the kitchen ticket, e.g. `no onion`. */
  note?: string | null;
  /** Cafe only: the extras chosen on this line, in group-then-option order; absent when none. */
  extras?: SaleLineExtra[] | null;
  /** From registration: additional discount % (read-only at sale) */
  purchaseAdditionalDiscount?: number | null;
  /** From registration: scheme (read-only at sale) */
  purchaseSchemeType?: SchemeType | null;
  purchaseSchemePayFor?: number | null;
  purchaseSchemeFree?: number | null;
  purchaseSchemePercentage?: number | null;
  /**
   * Rate the line is billed at, as the cart stored it: a picked rate's name, a system key
   * (`priceToRetail`, `maximumRetailPrice`, `costPrice`) or the batch's default rule rate on a
   * first add. Null after a manual price, disc or scheme edit, and on older lines.
   */
  appliedRateName?: string | null;
}

/** GST at one rate on a bill, as the API works it out. */
export interface GstRateRow {
  cgstPercent: number;
  sgstPercent: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
}

/** One line's taxable value and GST, as the API works it from the line's amount at its own rate. */
export interface SaleLineTax {
  taxableValue: number;
  /** Combined GST on the line (CGST + SGST, or IGST interstate); 0 on an untaxed line. */
  taxAmount: number;
  /** Combined GST rate, e.g. 5 for 2.5 + 2.5; 0 when the line carries none. */
  ratePercent: number;
  /** The line's amount with its GST inside. Absent from APIs that predate it. */
  totalAmount?: number;
}

/** A bill's totals as the printed invoice states them, computed by the API from the lines. */
export interface SaleTaxSummary {
  subTotal: number;
  additionalDiscount: number;
  taxableValue: number;
  rates: GstRateRow[];
  cgstTotal: number;
  sgstTotal: number;
  roundOff: number;
  /** Each line's rate before tax, in line order. */
  lineRates: Array<number | null>;
  /** Each line's taxable value and GST, in line order. Absent from older API builds. */
  lines?: SaleLineTax[] | null;
}

/** QR table bills only: what was paid at the table, and what the counter collects or returns. */
export interface QrPrepaidFields {
  prepaidAmount?: number | null;
  balanceDue?: number | null;
  /** Never negative: what the counter collects. */
  amountToCollect?: number | null;
  /** Never negative: what the counter hands back when the guest prepaid more than the bill. */
  amountToReturn?: number | null;
}

export interface CheckoutResponse extends SaleChargesFields, QrPrepaidFields {
  invoiceId: string;
  invoiceNo: string;
  businessType: string;
  userId: string;
  shopId: string;
  items: CheckoutItemResponse[];
  subTotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  paymentMethod: PaymentMethod | string;
  /** Amount paid in cash now (split-aware). */
  cashAmount?: number | null;
  /** Amount paid online now (split-aware). */
  onlineAmount?: number | null;
  /** Amount posted to the credit ledger (split-aware). */
  creditAmount?: number | null;
  status: string;
  totalCost?: number | null;
  revenueBeforeTax?: number | null;
  revenueAfterTax?: number | null;
  totalProfit?: number | null;
  marginPercent?: number | null;
  billingMode?: BillingMode;
  creditEntryId?: string | null;
}

/** Where a sale's charge-GST choice came from: this bill, the shop's memory, or the default. */
export type SaleChargeGstSource = 'STATED' | 'SHOP' | 'DEFAULT';

/**
 * Charges the shop adds to a sale bill (delivery, other) and how GST is charged on them. Amounts
 * are before GST; `chargesTax` is their GST, already inside `taxTotal` and the heads.
 */
export interface SaleChargesFields {
  deliveryCharge?: number | null;
  otherCharges?: number | null;
  deliveryChargeGst?: ChargeGst | null;
  otherChargesGst?: ChargeGst | null;
  deliveryChargeGstSource?: SaleChargeGstSource | null;
  otherChargesGstSource?: SaleChargeGstSource | null;
  chargesTax?: number | null;
  /** False when the bill carries no GST at all (shop without GSTIN, tax-free billing mode). */
  taxApplicable?: boolean | null;
}

/** Sets the charges on an open bill; a field left out keeps what the bill has, 0 removes it. */
export interface UpdateCartChargesDto {
  purchaseId: string;
  deliveryCharge?: number;
  otherCharges?: number;
  deliveryChargeGst?: ChargeGst;
  otherChargesGst?: ChargeGst;
  clearDeliveryChargeGst?: boolean;
  clearOtherChargesGst?: boolean;
}

// Cart types
export interface CartResponse extends SaleChargesFields, QrPrepaidFields {
  purchaseId: string;
  invoiceId: string;
  invoiceNo: string;
  businessType: string;
  userId: string;
  shopId: string;
  items: CheckoutItemResponse[];
  subTotal: number;
  taxTotal: number;
  sgstAmount?: number;
  cgstAmount?: number;
  discountTotal: number;
  saleAdditionalDiscountTotal: number;
  grandTotal: number;
  /** Null when no line carries tax. */
  taxSummary?: SaleTaxSummary | null;
  status: string;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  customerDlNo?: string;
  customerPan?: string;
  customerId?: string;
  paymentMethod?: PaymentMethod | string;
  /** Amount paid in cash now (split-aware). Absent on legacy completed rows. */
  cashAmount?: number | null;
  /** Amount paid online now (split-aware). Absent on legacy completed rows. */
  onlineAmount?: number | null;
  /** Amount posted to the credit ledger (split-aware). Absent on legacy rows. */
  creditAmount?: number | null;
  /** Cash the customer handed over, when the cashier entered it; else null. */
  cashReceived?: number | null;
  /** Change handed back (cashReceived minus the cash due), computed by the API; else null. */
  changeReturned?: number | null;
  totalCost?: number | null;
  revenueBeforeTax?: number | null;
  revenueAfterTax?: number | null;
  totalProfit?: number | null;
  marginPercent?: number | null;
  billingMode?: BillingMode;
  /** Present when checkout completion left a customer due in credit ledger. */
  creditEntryId?: string | null;
  /** Daily order token (cafe / menu-billing verticals). */
  tokenNo?: string | null;
  documentType?: DocumentType | null;
  estimateState?: EstimateState | null;
  estimateNo?: string | null;
  convertedToPurchaseId?: string | null;
  sourceEstimateId?: string | null;
  /** True when the typed email / phone was not saved because the customer already has another. */
  emailNotSaved?: boolean | null;
  phoneNotSaved?: boolean | null;
}

export interface AddToCartDto {
  businessType: string;
  items: CheckoutItem[];
  purchaseId?: string;
  createNewQuotation?: boolean;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  customerDlNo?: string;
  customerPan?: string;
  customerId?: string;
  customerPartyType?: string;
  /** Optional link to a registered StockKart user for this party. */
  customerUserId?: string;
}

export interface CreateQuotationDto {
  businessType: string;
  /** Cafe: opens the bill of this table, or returns the one its session already has. */
  cafeTableId?: string;
  customerId?: string;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  customerDlNo?: string;
  customerPan?: string;
  customerPartyType?: string;
  customerUserId?: string;
}

export interface CreateEstimateDto {
  businessType: string;
  customerId?: string;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  customerDlNo?: string;
  customerPan?: string;
  customerPartyType?: string;
  customerUserId?: string;
}

export interface QuotationSummary {
  purchaseId: string;
  status: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  /** Daily order token (cafe). */
  tokenNo?: string | null;
  itemCount: number;
  grandTotal: number;
  /** A cafe table's bill: Dine In shows it. Absent on older APIs. */
  tableBill?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuotationListResponse {
  quotations: QuotationSummary[];
}

export interface EstimateSummary {
  purchaseId: string;
  estimateNo?: string | null;
  status: string;
  estimateState: EstimateState;
  billingMode?: BillingMode | null;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  itemCount: number;
  grandTotal: number;
  convertedToPurchaseId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EstimateListResponse {
  estimates: EstimateSummary[];
  page?: number;
  size?: number;
  total?: number;
  totalPages?: number;
}

export interface ConvertEstimateResponse {
  estimateId: string;
  estimateNo?: string | null;
  salePurchaseId: string;
}

export interface UpdateCartStatusDto {
  purchaseId: string;
  status: string;
  /** Canonical PaymentMethod (one of the 6 values). */
  paymentMethod: PaymentMethod | string;
  /** Amount paid in cash now (new split-aware field). */
  cashAmount?: number;
  /** Amount paid online now (new split-aware field). */
  onlineAmount?: number;
  /** Amount that posts to the customer credit ledger (new split-aware field). */
  creditAmount?: number;
  /**
   * Legacy paid-now amount on a CREDIT sale (the rest went to the ledger).
   * Kept for back-compat with older servers; new clients should send the
   * explicit cash/online/credit split.
   * @deprecated use `cashAmount`/`onlineAmount`/`creditAmount` instead.
   */
  creditPaidAmount?: number;
  /** Optional: cash the customer handed over for the cash leg. The API computes the change. */
  cashReceived?: number;
}

/** The cash on screen and what was handed over, for the live Amount Refund line. */
export interface CashChangeRequest {
  cashDue: number;
  cashReceived: number;
}

export interface CashChangeResponse {
  changeReturned: number | null;
}

// Purchase History types
export interface Purchase extends SaleChargesFields {
  purchaseId: string;
  invoiceId: string;
  invoiceNo: string;
  businessType: string;
  userId: string;
  shopId: string;
  items: CheckoutItemResponse[];
  subTotal: number;
  taxTotal: number;
  sgstAmount?: number;
  cgstAmount?: number;
  discountTotal: number;
  saleAdditionalDiscountTotal?: number | null;
  grandTotal: number;
  /** Null when no line carries tax. */
  taxSummary?: SaleTaxSummary | null;
  soldAt: string;
  status: string;
  paymentMethod: PaymentMethod | string;
  /** Amount paid in cash now (split-aware). Absent on legacy completed rows. */
  cashAmount?: number | null;
  /** Amount paid online now (split-aware). Absent on legacy completed rows. */
  onlineAmount?: number | null;
  /** Amount posted to the credit ledger (split-aware). Absent on legacy rows. */
  creditAmount?: number | null;
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  totalCost?: number | null;
  revenueBeforeTax?: number | null;
  revenueAfterTax?: number | null;
  totalProfit?: number | null;
  marginPercent?: number | null;
  billingMode?: BillingMode;
}

export interface PurchaseHistoryResponse {
  purchases: Purchase[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GetPurchasesParams {
  page?: number;
  limit?: number;
  order?: string; // e.g., "soldAt:desc"
  status?: string; // Filter by status (e.g., "COMPLETED", "CANCELLED")
}

export interface SearchPurchasesParams {
  /**
   * Free text matched against a customer's name, phone, email or address.
   *
   * This is the one box the counter types into. There are no separate name,
   * phone or email parameters: the person typing should not have to say which
   * of the four they are holding, and an exact name would reach almost no party
   * anyway -- one is entered as its trading name and stored with its town
   * appended.
   */
  customer?: string;
  /** One exact customer: only their completed sales. Combines with the dates only. */
  customerId?: string;
  invoiceNo?: string;
  /** Part of a product's name: only sales with such a line. */
  product?: string;
  /** Inclusive first sale date, yyyy-MM-dd. */
  from?: string;
  /** Inclusive last sale date, yyyy-MM-dd. */
  to?: string;
  page?: number;
  limit?: number;
}

export interface SearchPurchasesResponse {
  purchases: Purchase[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CustomerProductSaleEntry {
  soldAt: string;
  invoiceNo: string;
  purchaseId: string;
  quantity: number;
  priceToRetail: number;
  lineTotal: number;
  saleAdditionalDiscount?: number | null;
  schemeType?: 'FIXED_UNITS' | 'PERCENTAGE' | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemePercentage?: number | null;
}

export interface CustomerProductHistoryGroup {
  lastSale: CustomerProductSaleEntry | null;
  history: CustomerProductSaleEntry[];
}

export interface CustomerProductHistoryResponse {
  bySellableRef: Record<string, CustomerProductHistoryGroup>;
}

export interface GetCustomerProductHistoryParams {
  customerId?: string;
  customerPhone?: string;
  sellableRefs: string[];
  limit?: number;
  excludePurchaseId?: string;
}

// Refund types
export interface RefundItem {
  /** The stock lot, for a line sold from stock. */
  inventoryId?: string;
  /** The line's sellable ref, for a cooked dish sold without a stock lot. */
  sellableRef?: string;
  /** Which line, when the bill holds two of one dish; the API takes the first otherwise. */
  lineRef?: string;
  quantity: number;
}

export interface CreateRefundDto {
  purchaseId: string;
  items: RefundItem[];
  reason?: string | null;
  paymentMethod: PaymentMethod | string;
  cashAmount?: number;
  onlineAmount?: number;
  creditAmount?: number;
}

export interface RefundedItem {
  inventoryId: string;
  name: string;
  /** Names of the extras the dish was sold with; absent when none. */
  extras?: string[] | null;
  quantity: number;
  priceToRetail: number;
  itemRefundAmount: number;
}

export interface RefundResponse {
  refundId: string;
  creditNoteNo?: string;
  purchaseId: string;
  refundedItems: RefundedItem[];
  refundAmount: number;
  totalItemsRefunded: number;
  createdAt: string;
}

export interface Refund {
  refundId: string;
  /** Display number for returns / GSTR-1 (e.g. CN-00001). */
  creditNoteNo?: string;
  purchaseId: string;
  invoiceNo: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  refundAmount: number;
  totalItemsRefunded: number;
  /** Per SKU lines when stored on document (omit on very old refunds). */
  refundedItems?: RefundedItem[] | null;
  reason: string | null;
  createdAt: string;
}

export interface GetRefundsParams {
  page?: number;
  limit?: number;
  invoiceNo?: string;
  customerPhone?: string;
  customerId?: string;
  customerEmail?: string;
}

export interface GetRefundsResponse {
  refunds: Refund[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Upload Token types (QR Code Upload Flow)
export type UploadStatus =
  | 'PENDING'
  | 'UPLOADING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'EXPIRED';

export interface CreateUploadTokenResponse {
  token: string;
  uploadUrl: string;
  expiresInSeconds: number;
}

export interface ValidateUploadTokenResponse {
  token: string;
  status: UploadStatus;
  expiresAt: string;
  errorMessage: string | null;
}

export interface UploadStatusResponse {
  token: string;
  status: UploadStatus;
  parsedInventoryId: string | null;
  errorMessage: string | null;
}

export interface ParsedItemsResponse {
  items: ParseInvoiceItem[];
  totalItems: number;
  vendorPurchaseInvoice?: ParsedVendorInvoiceDto | null;
}

/** Shop barcode pool / label types. */
export type BarcodePoolStatus = 'UNUSED' | 'ATTACHED';
/** GENERATED: a pool row (generated here or attached via Attach). EXISTING: a product's own barcode. */
export type BarcodeSource = 'GENERATED' | 'EXISTING';
/** List filter: a pool status, or UNUSED codes waiting for the owner's delete decision. */
export type BarcodeListStatus = BarcodePoolStatus | 'DELETE_REQUESTED';

export interface BarcodePoolItem {
  /** Null on EXISTING rows (no pool row); rows are keyed by `code`. */
  id: string | null;
  code: string;
  status: BarcodePoolStatus;
  source?: BarcodeSource;
  productId?: string | null;
  batchId?: string | null;
  labelName?: string | null;
  labelCompany?: string | null;
  labelPrice?: number | null;
  createdAt?: string | null;
  /** EXISTING rows: in-stock products sharing the code; each prints its own sticker. */
  productCount?: number | null;
  /** Set while a delete request waits for the owner. */
  deleteRequestedAt?: string | null;
  /** Who asked for the delete (their name when they asked). */
  deleteRequestedByName?: string | null;
}

export interface DeleteBarcodesResponse {
  deleted: number;
  /** Asked-for codes not deleted (attached meanwhile, already gone). */
  skipped: number;
}

export interface BarcodeDeleteRequestResponse {
  requested: number;
}

export interface GenerateBarcodesRequest {
  count?: number;
  batchId?: string;
}

export interface GenerateBarcodesResponse {
  items: BarcodePoolItem[];
}

export interface BarcodePoolListResponse {
  items: BarcodePoolItem[];
}

export interface AttachBarcodeRequest {
  productId: string;
}

export interface BarcodeLabelsRequest {
  productIds?: string[];
  codes?: string[];
  /** Optional code → inventoryId map so the server resolves lot values from the scanned row. */
  inventoryIds?: Record<string, string>;
}

export interface BarcodeLabelDto {
  code: string;
  name?: string | null;
  companyName?: string | null;
  price?: number | null;
  productId?: string | null;
}
