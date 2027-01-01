import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { FileText, Printer, Receipt } from 'lucide-react';
import { creditNoteApi, type CreditNoteSource } from '../api/credit-note.api';
import { invoiceSettingsApi } from '../api/invoice-settings.api';
import type { PrinterType } from '../api/endpoints';
import { PrintBridgeNotice } from './PrintBridgeNotice';
import { useDotMatrixPrint } from './useDotMatrixPrint';
import {
  Box,
  Button,
  Icon,
  Inline,
  Modal,
  Spinner,
  Stack,
  Text,
  cn,
  productChrome,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { useSharePdf } from './useSharePdf';
import { useSkipPrintOptions } from './useSkipPrintOptions';

export type { PrinterType, CreditNoteSource };

interface PrintCreditNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  source: CreditNoteSource;
  documentId: string;
  creditNoteNo?: string;
  onError?: (message: string) => void;
  /** Called once the bridge confirms the note actually reached the printer. */
  onSuccess?: (message: string) => void;
  /** Called when the note was already on its way, or still printing when polling stopped. */
  onInfo?: (message: string) => void;
}

const PRINTER_OPTIONS: Array<{
  value: PrinterType;
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    value: 'NORMAL',
    title: 'Normal',
    description: 'Standard A4 for laser or inkjet printers',
    icon: FileText,
  },
  {
    value: 'DOT_MATRIX',
    title: 'Dot Matrix',
    description: '10×12 in text file for impact printers',
    icon: Printer,
  },
  {
    value: 'THERMAL_3INCH',
    title: 'Thermal (3-inch)',
    description: '80mm receipt roll',
    icon: Receipt,
  },
  {
    value: 'THERMAL_2INCH',
    title: 'Thermal (2-inch)',
    description: '58mm receipt roll',
    icon: Receipt,
  },
];

export function PrintCreditNoteModal({
  isOpen,
  onClose,
  source,
  documentId,
  creditNoteNo,
  onError,
  onSuccess,
  onInfo,
}: PrintCreditNoteModalProps) {
  const [printerType, setPrinterType] = useState<PrinterType>('NORMAL');
  const [shopDefault, setShopDefault] = useState<PrinterType | null>();
  const [isGenerating, setIsGenerating] = useState(false);
  const sharer = useSharePdf(onClose, isOpen);

  useEffect(() => {
    if (!isOpen) {
      // Forgotten so the next opening waits for the current default.
      setShopDefault(undefined);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const settings = await invoiceSettingsApi.get();
        if (cancelled) return;
        const next = settings.defaultPrinterType;
        setShopDefault(next);
        setPrinterType(next);
      } catch {
        if (!cancelled) {
          setShopDefault(null);
          setPrinterType('NORMAL');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const filePrefix = source === 'vendor' ? 'debit-note' : 'credit-note';

  const handlePreviewPdf = async (print = true) => {
    setIsGenerating(true);
    try {
      const pdfBlob =
        source === 'customer'
          ? await creditNoteApi.getCustomerCreditNotePdf(documentId, printerType)
          : await creditNoteApi.getVendorCreditNotePdf(documentId, printerType);
      await sharer.share(pdfBlob, `${filePrefix}-${creditNoteNo || documentId}.pdf`, print);
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : source === 'vendor'
          ? 'Failed to download debit note PDF'
          : 'Failed to download credit note PDF';
      onError?.(message);
      return false;
    } finally {
      setIsGenerating(false);
    }
  };

  const isDotMatrix = printerType === 'DOT_MATRIX';
  const dotMatrix = useDotMatrixPrint({
    enabled: isOpen && isDotMatrix,
    source: source === 'vendor' ? 'VENDOR_RETURN' : 'REFUND',
    documentId,
    documentLabel: source === 'vendor' ? 'debit note' : 'credit note',
    onClose,
    onSuccess,
    onInfo,
    onError,
  });
  const { hidden } = useSkipPrintOptions({
    isOpen,
    shopDefault,
    tapPending: Boolean(sharer.tapToShare),
    documentLabel: source === 'vendor' ? 'debit note' : 'credit note',
    print: handlePreviewPdf,
  });
  const isBusy = isGenerating || dotMatrix.isPrinting;
  const handleClose = isBusy ? undefined : onClose;
  const modalTitle = source === 'vendor' ? 'Print Debit Note' : 'Print Credit Note';
  const modalHint =
    source === 'vendor'
      ? 'Choose a print layout for this debit note.'
      : 'Choose a print layout for this credit note.';

  return (
    <Modal open={isOpen && !hidden} onClose={handleClose} size="sm">
      <Modal.Header title={modalTitle} onClose={handleClose} />
      <Modal.Body>
        <Stack gap="md">
          <Text color="secondary">{modalHint}</Text>
          <Box
            className={cn(productChrome.printOptionList, isBusy && surfaceChrome.busyDim)}
            role="radiogroup"
            aria-label="Printer type"
          >
            {PRINTER_OPTIONS.map((option) => {
              const selected = printerType === option.value;
              const isDefault = shopDefault === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  variant="ghost"
                  fullWidth
                  align="start"
                  role="radio"
                  aria-checked={selected}
                  disabled={isBusy}
                  className={cn(
                    productChrome.printOption,
                    selected && productChrome.printOptionSelected,
                  )}
                  onClick={() => {
                    if (!isBusy) {
                      setPrinterType(option.value);
                    }
                  }}
                >
                  <Box className={productChrome.printOptionIcon} aria-hidden>
                    <Icon icon={option.icon} size="md" />
                  </Box>
                  <Box className={productChrome.printOptionBody}>
                    <Text as="span" className={productChrome.printOptionTitle}>
                      {option.title}
                      {isDefault ? ' (Shop default)' : ''}
                    </Text>
                    <Text as="span" className={productChrome.printOptionDesc}>
                      {option.description}
                    </Text>
                  </Box>
                  <Box className={productChrome.printOptionRadio} aria-hidden />
                </Button>
              );
            })}
          </Box>
          {isDotMatrix ? (
            <PrintBridgeNotice status={dotMatrix.status} checking={dotMatrix.checking} />
          ) : null}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="outline" onClick={onClose} disabled={isBusy}>
          Cancel
        </Button>
        {isDotMatrix ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void handlePreviewPdf(false)}
            disabled={isBusy || !documentId}
          >
            {isGenerating ? (
              <Inline gap="sm" align="center">
                <Spinner size="sm" />
                Generating…
              </Inline>
            ) : (
              sharer.previewLabel
            )}
          </Button>
        ) : null}
        {sharer.tapToShare}
        <Button
          type="button"
          variant="solid"
          onClick={() => void (isDotMatrix ? dotMatrix.print() : handlePreviewPdf())}
          disabled={isBusy || !documentId || (isDotMatrix && dotMatrix.checking)}
        >
          {isBusy ? (
            <Inline gap="sm" align="center">
              <Spinner size="sm" />
              {dotMatrix.isPrinting ? 'Printing…' : 'Generating…'}
            </Inline>
          ) : isDotMatrix ? (
            dotMatrix.printsThroughBridge ? (
              'Print'
            ) : (
              'Download printer file'
            )
          ) : (
            sharer.pdfLabel
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
