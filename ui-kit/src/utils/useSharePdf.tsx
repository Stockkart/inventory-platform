import { useCallback, useState, type ReactNode } from 'react';
import { Button } from '../forms/Button';
import styles from './useSharePdf.module.css';
import { getEntryLayout } from './entryLayout';
import { sharePdfOrOpen, type ShareResult } from './sharePdfOrOpen';

/**
 * Share the PDF on cards, open it on the grid. When the tap expired during the download,
 * `pendingShare` is a "Tap to share" button holding the PDF, fixed above any drawer so it is
 * always in view; it is null otherwise, and
 * unmounting the host drops the held share with its state.
 */
export function useSharePdf(open: (blob: Blob, filename: string) => void): {
  sharePdf: (blob: Blob, filename: string) => Promise<ShareResult>;
  pendingShare: ReactNode;
} {
  const [pending, setPending] = useState<(() => Promise<ShareResult>) | null>(null);

  const sharePdf = useCallback(
    async (blob: Blob, filename: string) => {
      const result = await sharePdfOrOpen(blob, filename, { layout: getEntryLayout(), open });
      if (result.status === 'needs-tap') setPending(() => result.share);
      return result;
    },
    [open],
  );

  const pendingShare = pending ? (
    <div className={styles.pendingShare}>
      <Button
        type="button"
        variant="solid"
        onClick={() => {
          const retry = pending;
          setPending(null);
          void retry();
        }}
      >
        Tap to share
      </Button>
    </div>
  ) : null;

  return { sharePdf, pendingShare };
}
