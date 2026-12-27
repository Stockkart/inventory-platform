/** Which printer a job goes to. Pure, so every rule is tested without a printer. */
import type { PrinterChoice, PrinterSelection } from '@inventory-platform/device';

const VIRTUAL = /print to pdf|xps|onenote|^fax$|\bpdf\b/i;

export function isVirtualPrinter(name: string): boolean {
  return VIRTUAL.test(name);
}

export type Choice =
  | { printer: string }
  | { ask: 'not-chosen' | 'missing' | 'virtual'; saved?: string };

export function choosePrinter(
  oneOff: string | undefined,
  saved: PrinterSelection | undefined,
  printers: PrinterChoice[],
): Choice {
  const selection: PrinterSelection | undefined = oneOff ? { kind: 'named', name: oneOff } : saved;
  if (!selection) return { ask: 'not-chosen' };
  if (selection.kind === 'windows-default') {
    const fallback = printers.find((p) => p.isDefault);
    if (!fallback) return { ask: 'missing' };
    return fallback.isVirtual ? { ask: 'virtual' } : { printer: fallback.name };
  }
  return printers.some((p) => p.name === selection.name)
    ? { printer: selection.name }
    : { ask: 'missing', saved: selection.name };
}
