export type ShareResult =
  | { status: 'shared' }
  | { status: 'cancelled' }
  | { status: 'opened' }
  | { status: 'needs-tap'; share: () => Promise<ShareResult> };

export interface SharePdfOptions {
  layout: 'cards' | 'grid';
  /** Used for the grid layout and as the fallback when sharing is unavailable or fails. */
  open: (blob: Blob, filename: string) => void;
}

/**
 * Cards (phone/tablet): hand the PDF to the OS share sheet. Grid: open it like before.
 *
 * `AbortError` (sheet closed) does nothing. `NotAllowedError` means the tap expired while the
 * PDF downloaded, so the caller gets a `share` closure to run from a fresh tap; that retry
 * falls back to `open` on any failure other than cancel.
 */
export async function sharePdfOrOpen(
  blob: Blob,
  filename: string,
  opts: SharePdfOptions,
): Promise<ShareResult> {
  const fallback = (): ShareResult => {
    opts.open(blob, filename);
    return { status: 'opened' };
  };
  if (opts.layout === 'grid') return fallback();

  const file = new File([blob], filename, { type: 'application/pdf' });
  const canShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    navigator.canShare?.({ files: [file] }) === true;
  if (!canShare) return fallback();

  const attempt = async (retryOnExpiry: boolean): Promise<ShareResult> => {
    try {
      await navigator.share({ files: [file] });
      return { status: 'shared' };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') return { status: 'cancelled' };
      if (name === 'NotAllowedError' && retryOnExpiry) {
        return { status: 'needs-tap', share: () => attempt(false) };
      }
      return fallback();
    }
  };
  return attempt(true);
}
