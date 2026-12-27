/** Checks what the page sent before the main process acts on it. */
import type { PrintDocumentType } from '@inventory-platform/device';
import { DOCUMENT_TYPES } from './settings';

const isLength = (value: unknown) => typeof value === 'number' && value > 0 && value < 10_000;

export function isRequest(value: unknown): boolean {
  const request = value as {
    type?: unknown;
    title?: unknown;
    printer?: unknown;
    content?: { kind?: unknown; bytes?: unknown; html?: unknown; page?: Record<string, unknown> };
  } | null;
  if (!request || !DOCUMENT_TYPES.includes(request.type as PrintDocumentType)) return false;
  if (typeof request.title !== 'string') return false;
  if (request.printer !== undefined && typeof request.printer !== 'string') return false;
  const content = request.content;
  if (content?.kind === 'pdf') return content.bytes instanceof Uint8Array;
  return (
    content?.kind === 'html' &&
    typeof content.html === 'string' &&
    isLength(content.page?.widthMm) &&
    isLength(content.page?.heightMm)
  );
}
