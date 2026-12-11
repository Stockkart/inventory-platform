import type {
  InvoiceBranding,
  InvoiceBrandingChoicesDto,
  InvoiceBrandingKind,
} from './invoice-settings.types.js';

/** Logo, signature and watermark on bills: pure helpers behind `InvoiceBrandingCard`. */

export const INVOICE_BRANDING_KINDS: readonly InvoiceBrandingKind[] = [
  'logo',
  'signature',
  'watermark',
];

export const INVOICE_BRANDING_MAX_BYTES = 2 * 1024 * 1024;

/** Value for a file input's `accept`. */
export const INVOICE_BRANDING_ACCEPT = 'image/png,image/jpeg';

/** The same wording the server uses, so a refusal reads the same wherever it is caught. */
export const INVOICE_BRANDING_TYPE_MESSAGE = 'Image must be a PNG or JPEG';
export const INVOICE_BRANDING_SIZE_MESSAGE = 'Image must be at most 2 MB';

const ALLOWED_TYPES = ['image/png', 'image/jpeg'];
const ALLOWED_EXTENSION = /\.(png|jpe?g)$/i;

/**
 * Why a picked file cannot be used as a bill image, or null when it can. Checked before the
 * upload so a wrong file never leaves the device; the server checks again.
 */
export function invoiceBrandingFileProblem(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  // Some systems hand over a file with no type; fall back to its name then.
  const typeOk = file.type ? ALLOWED_TYPES.includes(file.type) : ALLOWED_EXTENSION.test(file.name);
  if (!typeOk) return INVOICE_BRANDING_TYPE_MESSAGE;
  if (file.size > INVOICE_BRANDING_MAX_BYTES) return INVOICE_BRANDING_SIZE_MESSAGE;
  return null;
}

/** The choices as the save and preview requests carry them, without the stored-image facts. */
export function invoiceBrandingChoices(branding: InvoiceBranding): InvoiceBrandingChoicesDto {
  const { logo, signature, watermark } = branding;
  return {
    logo: { enabled: logo.enabled, position: logo.position, size: logo.size },
    signature: { enabled: signature.enabled, size: signature.size },
    watermark: {
      enabled: watermark.enabled,
      placement: watermark.placement,
      fade: watermark.fade,
    },
  };
}

/**
 * Local state after an upload or removal of one image.
 *
 * The server answers with the saved settings, but the choices on screen may not be saved yet.
 * So the stored-image facts always come from the server, and the choices on screen are kept,
 * except for the image that was just added or removed, which takes the server's choices.
 */
export function mergeBrandingAfterImageChange(
  local: InvoiceBranding,
  server: InvoiceBranding,
  changed: InvoiceBrandingKind,
): InvoiceBranding {
  const keepsLocalChoices = (kind: InvoiceBrandingKind) =>
    kind !== changed || local[kind].present === server[kind].present;
  const merged = invoiceBrandingChoices(local);
  return {
    canEdit: server.canEdit,
    logo: { ...server.logo, ...(keepsLocalChoices('logo') ? merged.logo : {}) },
    signature: {
      ...server.signature,
      ...(keepsLocalChoices('signature') ? merged.signature : {}),
    },
    watermark: {
      ...server.watermark,
      ...(keepsLocalChoices('watermark') ? merged.watermark : {}),
    },
  };
}
