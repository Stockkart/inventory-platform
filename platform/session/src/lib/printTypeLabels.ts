import type { PrintDocumentType } from '@inventory-platform/device';

export const PRINT_TYPE_LABELS: Record<PrintDocumentType, string> = {
  bill: 'Bills',
  kitchen: 'Kitchen tickets',
  label: 'Barcode labels',
  sheet: 'Sheets',
};
