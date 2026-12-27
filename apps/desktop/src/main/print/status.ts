/** Turns what Windows answers (as JSON) into printers and printer state. */
import type { PrinterChoice } from '@inventory-platform/device';
import { isVirtualPrinter } from './choose';
import type { PrinterState } from './service';

/** Win32_Printer.DetectedErrorState values that stop a print. */
const FAULTS: Record<number, string> = {
  4: 'The printer is out of paper.',
  6: 'The printer is out of toner.',
  7: 'A printer door is open.',
  8: 'The paper is jammed.',
};
const OFFLINE_ERROR = 9;

interface Snapshot {
  printer?: { WorkOffline?: boolean; DetectedErrorState?: number } | null;
  jobs?: { DocumentName?: string }[];
}

export function readPrinterState(answer: unknown): PrinterState {
  const { printer, jobs } = (answer ?? {}) as Snapshot;
  const error = printer?.DetectedErrorState ?? 0;
  return {
    offline: printer?.WorkOffline === true || error === OFFLINE_ERROR,
    problem: FAULTS[error] ?? null,
    jobs: (jobs ?? []).map((job) => job.DocumentName ?? ''),
  };
}

export function readPrinters(answer: unknown): PrinterChoice[] {
  const rows = (Array.isArray(answer) ? answer : [answer]) as {
    Name?: string;
    Default?: boolean;
  }[];
  return rows.flatMap((row) =>
    typeof row?.Name === 'string'
      ? [{ name: row.Name, isDefault: row.Default === true, isVirtual: isVirtualPrinter(row.Name) }]
      : [],
  );
}
