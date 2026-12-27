import { useEffect, useState } from 'react';
import {
  getDevice,
  type PrintDocumentType,
  type PrinterChoice,
  type PrinterSelection,
  type PrintSettings,
} from '@inventory-platform/device';
import { PRINT_TYPE_LABELS, useNotify } from '@inventory-platform/session';
import {
  Box,
  Button,
  Inline,
  Select,
  Stack,
  Text,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { openLocalBarcodeLabelPrint } from '../lib/printBarcodeLabels';
import { printOnDevice } from '../lib/printOnDevice';

const TYPES: readonly PrintDocumentType[] = ['bill', 'kitchen', 'label', 'sheet'];
const WINDOWS_DEFAULT = 'windows-default';

function testPage(type: PrintDocumentType) {
  const page = type === 'sheet' ? { widthMm: 210, heightMm: 297 } : { widthMm: 72, heightMm: 80 };
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:${page.widthMm}mm ${page.heightMm}mm;margin:2mm}body{font-family:Arial,sans-serif;font-weight:700}</style></head><body><p>StockKart test print</p><p>${PRINT_TYPE_LABELS[type]}</p></body></html>`;
  return {
    type,
    title: `Test ${type} ${Date.now()}`,
    content: { kind: 'html' as const, html, page },
  };
}

/**
 * "Printers" tab on the Profile page, desktop app only: which printer each kind of document goes
 * to. The choices belong to this computer, not to the shop or the signed-in user.
 */
export function PrintersSection() {
  const printing = getDevice().printing;
  const [printers, setPrinters] = useState<PrinterChoice[]>([]);
  const [settings, setSettings] = useState<PrintSettings>({});

  useEffect(() => {
    if (!printing) return;
    void Promise.all([printing.printers(), printing.settings()]).then(([list, saved]) => {
      setPrinters(list);
      setSettings(saved);
    });
  }, [printing]);

  if (!printing) return null;

  const save = async (type: PrintDocumentType, value: string) => {
    const selection: PrinterSelection | null =
      value === ''
        ? null
        : value === WINDOWS_DEFAULT
        ? { kind: 'windows-default' }
        : { kind: 'named', name: value };
    setSettings(await printing.save(type, selection));
  };

  const test = (type: PrintDocumentType) => {
    // A label test goes through the real label path, so the shop's roll size is checked too.
    if (type === 'label') {
      openLocalBarcodeLabelPrint([{ code: '8900000000017', name: 'Test label' }]);
      return;
    }
    printOnDevice(testPage(type)).catch((err: unknown) =>
      useNotify.error(err instanceof Error ? err.message : 'Test print failed'),
    );
  };

  return (
    <Box className={surfaceChrome.appearanceSection}>
      <Stack gap="xs">
        <Text variant="heading3" as="h2">
          Printers on this computer
        </Text>
        <Text color="secondary">
          Print sends straight to these, without asking. A type left unset asks at its first print.
        </Text>
      </Stack>

      {TYPES.map((type) => {
        const saved = settings[type];
        const value = !saved ? '' : saved.kind === 'named' ? saved.name : WINDOWS_DEFAULT;
        const gone = saved?.kind === 'named' && !printers.some((p) => p.name === saved.name);
        return (
          <Box key={type} className={surfaceChrome.appearanceGroup}>
            <Text weight="semibold">{PRINT_TYPE_LABELS[type]}</Text>
            <Inline gap="sm" align="center">
              <Select
                aria-label={`Printer for ${PRINT_TYPE_LABELS[type]}`}
                value={value}
                onChange={(e) => void save(type, e.target.value)}
                options={[
                  { value: '', label: 'Ask at first print' },
                  { value: WINDOWS_DEFAULT, label: 'Windows default' },
                  ...printers.map((p) => ({ value: p.name, label: p.name })),
                  ...(gone ? [{ value: saved.name, label: `${saved.name} (not found)` }] : []),
                ]}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => test(type)}>
                Test print
              </Button>
            </Inline>
          </Box>
        );
      })}
    </Box>
  );
}
