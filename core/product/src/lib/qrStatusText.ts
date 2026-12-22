import type { UploadStatus } from '@inventory-platform/product/types';

/** What the QR upload dialog says while the phone upload is in progress. */
export function qrStatusText(status: UploadStatus | null): string {
  if (status === 'UPLOADING') return 'Uploading photos from your phone...';
  if (status === 'PROCESSING') return 'Reading the invoice...';
  if (status === 'COMPLETED') return 'Invoice read.';
  return 'Waiting for photos from your phone...';
}
