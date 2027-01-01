/** Sale invoice template / field-visibility settings for a shop. */
export type InvoicePrinterType = 'NORMAL' | 'DOT_MATRIX' | 'THERMAL_3INCH' | 'THERMAL_2INCH';

export type InvoiceBillingModePreview = 'REGULAR' | 'BASIC';

export type InvoicePartyParent = 'showSellerDetails' | 'showBuyerDetails';

export type InvoiceShopValueKey =
  | 'name'
  | 'address'
  | 'tagline'
  | 'phone'
  | 'email'
  | 'gstin'
  | 'pan'
  | 'dlNo'
  | 'fssai';

export interface InvoiceFieldVisibility {
  showSellerDetails: boolean;
  showShopName: boolean;
  showShopAddress: boolean;
  showShopTagline: boolean;
  showShopPhone: boolean;
  showShopEmail: boolean;
  showShopGstin: boolean;
  showShopPan: boolean;
  showShopDlNo: boolean;
  showShopFssai: boolean;
  showBuyerDetails: boolean;
  showCustomerName: boolean;
  showCustomerAddress: boolean;
  showCustomerPhone: boolean;
  showCustomerEmail: boolean;
  showCustomerGstin: boolean;
  showCustomerPan: boolean;
  showCustomerDlNo: boolean;
  showPaymentMethod: boolean;
  /** Customer Paid and Amount Refund under the payment line, when the cashier entered them. */
  showCashReceived: boolean;
  /** Cafe: the daily order token on thermal and A4 bills. */
  showTokenNo: boolean;
  showTaxDetails: boolean;
  showAmountInWords: boolean;
  showAmountSaved: boolean;
  showAdditionalDiscount: boolean;
  showPack: boolean;
  showHsn: boolean;
  showMfg: boolean;
  showExpiry: boolean;
  showBatch: boolean;
  showMrp: boolean;
  showScheme: boolean;
  showLineDiscount: boolean;
  showSignatures: boolean;
}

/** The three images a shop can print on its bills. Also the `{kind}` path segment. */
export type InvoiceBrandingKind = 'logo' | 'signature' | 'watermark';

export type InvoiceLogoPosition = 'LEFT' | 'CENTER' | 'RIGHT';
export type InvoiceBrandingSize = 'SMALL' | 'MEDIUM' | 'LARGE';
export type InvoiceWatermarkPlacement = 'CENTER' | 'DIAGONAL';
export type InvoiceWatermarkFade = 'LIGHT' | 'MEDIUM' | 'STRONG';

/** What the shop chooses for each image; saved with the rest of the invoice settings. */
export interface InvoiceLogoChoices {
  enabled: boolean;
  position: InvoiceLogoPosition;
  size: InvoiceBrandingSize;
}

export interface InvoiceSignatureChoices {
  enabled: boolean;
  size: InvoiceBrandingSize;
}

export interface InvoiceWatermarkChoices {
  enabled: boolean;
  placement: InvoiceWatermarkPlacement;
  fade: InvoiceWatermarkFade;
}

/** Facts about the stored image; all null until one is uploaded. */
export interface InvoiceBrandingImageInfo {
  present: boolean;
  width: number | null;
  height: number | null;
  bytes: number | null;
  updatedAt: string | null;
}

export interface InvoiceBranding {
  /** False for members who may view the settings but not change the images. */
  canEdit: boolean;
  logo: InvoiceBrandingImageInfo & InvoiceLogoChoices;
  signature: InvoiceBrandingImageInfo & InvoiceSignatureChoices;
  watermark: InvoiceBrandingImageInfo & InvoiceWatermarkChoices;
}

/** The `branding` part of a save or preview request. */
export interface InvoiceBrandingChoicesDto {
  logo?: InvoiceLogoChoices;
  signature?: InvoiceSignatureChoices;
  watermark?: InvoiceWatermarkChoices;
}

export interface InvoiceSettingsResponse {
  shopId: string;
  defaultPrinterType: InvoicePrinterType;
  footerNote: string;
  regularFields: InvoiceFieldVisibility;
  basicFields: InvoiceFieldVisibility;
  /** Absent on a server that does not have bill images yet. */
  branding?: InvoiceBranding;
}

export interface UpdateInvoiceSettingsDto {
  defaultPrinterType?: InvoicePrinterType;
  footerNote?: string;
  regularFields?: InvoiceFieldVisibility;
  basicFields?: InvoiceFieldVisibility;
  /** Send only when `branding.canEdit` is true; the server answers 403 otherwise. */
  branding?: InvoiceBrandingChoicesDto;
}

export interface PreviewInvoiceSettingsDto extends UpdateInvoiceSettingsDto {
  previewBillingMode?: InvoiceBillingModePreview;
  previewPrinterType?: InvoicePrinterType;
}

export const INVOICE_FIELD_TOGGLES: Array<{
  key: keyof InvoiceFieldVisibility;
  label: string;
  group: 'parties' | 'money' | 'columns' | 'footer';
  parent?: InvoicePartyParent;
  shopValueKey?: InvoiceShopValueKey;
  /** Listed only for this kind of shop. */
  verticalId?: string;
}> = [
  { key: 'showSellerDetails', label: 'Seller details', group: 'parties' },
  {
    key: 'showShopName',
    label: 'Name',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'name',
  },
  {
    key: 'showShopAddress',
    label: 'Address',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'address',
  },
  {
    key: 'showShopTagline',
    label: 'Tagline',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'tagline',
  },
  {
    key: 'showShopPhone',
    label: 'Phone',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'phone',
  },
  {
    key: 'showShopEmail',
    label: 'Email',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'email',
  },
  {
    key: 'showShopGstin',
    label: 'GSTIN',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'gstin',
  },
  {
    key: 'showShopPan',
    label: 'PAN',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'pan',
  },
  {
    key: 'showShopDlNo',
    label: 'D.L. No.',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'dlNo',
  },
  {
    key: 'showShopFssai',
    label: 'FSSAI',
    group: 'parties',
    parent: 'showSellerDetails',
    shopValueKey: 'fssai',
  },
  { key: 'showBuyerDetails', label: 'Buyer details', group: 'parties' },
  { key: 'showCustomerName', label: 'Name', group: 'parties', parent: 'showBuyerDetails' },
  { key: 'showCustomerAddress', label: 'Address', group: 'parties', parent: 'showBuyerDetails' },
  { key: 'showCustomerPhone', label: 'Phone', group: 'parties', parent: 'showBuyerDetails' },
  { key: 'showCustomerEmail', label: 'Email', group: 'parties', parent: 'showBuyerDetails' },
  { key: 'showCustomerGstin', label: 'GSTIN', group: 'parties', parent: 'showBuyerDetails' },
  { key: 'showCustomerPan', label: 'PAN', group: 'parties', parent: 'showBuyerDetails' },
  { key: 'showCustomerDlNo', label: 'D.L. No.', group: 'parties', parent: 'showBuyerDetails' },
  { key: 'showPaymentMethod', label: 'Payment method', group: 'parties' },
  {
    key: 'showTokenNo',
    label: 'Token number (thermal and A4 bills)',
    group: 'parties',
    verticalId: 'cafe',
  },
  { key: 'showCashReceived', label: 'Customer paid and amount refund', group: 'money' },
  {
    key: 'showTaxDetails',
    label: 'Tax details (CGST / SGST)',
    group: 'money',
  },
  { key: 'showAmountInWords', label: 'Amount in words', group: 'money' },
  { key: 'showAmountSaved', label: 'Amount saved', group: 'money' },
  { key: 'showAdditionalDiscount', label: 'Additional discount', group: 'money' },
  { key: 'showPack', label: 'Pack', group: 'columns' },
  { key: 'showHsn', label: 'HSN', group: 'columns' },
  { key: 'showMfg', label: 'MFG / MKT', group: 'columns' },
  { key: 'showExpiry', label: 'Expiry', group: 'columns' },
  { key: 'showBatch', label: 'Batch', group: 'columns' },
  { key: 'showMrp', label: 'MRP', group: 'columns' },
  { key: 'showScheme', label: 'Scheme', group: 'columns' },
  { key: 'showLineDiscount', label: 'Line discount', group: 'columns' },
  { key: 'showSignatures', label: 'Signatures', group: 'footer' },
];

/** Fields that stay editable on the Estimate template but are overridden at print for tax. */
export const ESTIMATE_TAX_OVERRIDE_HINT =
  'Tax columns print automatically on Regular (GST) estimates. Basic bills never show tax.';
