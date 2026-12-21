import { useEffect, useState, type ReactNode } from 'react';
import { Button, useEntryLayout, type ShareResult } from '@inventory-platform/ui-kit';
import { sharePdf } from '../lib/printDocument';

/**
 * The share-or-print step both print modals end with: label by layout, share the PDF, and when
 * the tap expired during the download, a "Tap to share" button that already holds the PDF.
 * `onDone` runs once the PDF is shared, opened or cancelled; not while a tap is pending.
 * A held share is dropped when `isOpen` turns false so a reopened modal never shows a stale button.
 */
export function useSharePdf(
  onDone: () => void,
  isOpen = true,
): {
  pdfLabel: string;
  /** Label for a secondary preview button, which also shares on cards. */
  previewLabel: string;
  share: (blob: Blob, filename: string) => Promise<void>;
  tapToShare: ReactNode;
} {
  const layout = useEntryLayout();
  const [pending, setPending] = useState<(() => Promise<ShareResult>) | null>(null);
  const cards = layout === 'cards';

  useEffect(() => {
    if (!isOpen) setPending(null);
  }, [isOpen]);

  const share = async (blob: Blob, filename: string) => {
    const result = await sharePdf(blob, filename);
    if (result.status === 'needs-tap') setPending(() => result.share);
    else onDone();
  };

  const tapToShare = pending ? (
    <Button
      type="button"
      variant="solid"
      onClick={() => {
        const retry = pending;
        setPending(null);
        void retry().then(() => onDone());
      }}
    >
      Tap to share
    </Button>
  ) : null;

  return {
    pdfLabel: cards ? 'Share / Print PDF' : 'Generate PDF',
    previewLabel: cards ? 'Share / Print PDF' : 'Preview PDF',
    share,
    tapToShare,
  };
}
