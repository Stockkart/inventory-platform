/**
 * Printing without a dialog, on hosts that can do it (the desktop app). Screens ask
 * `getDevice().printing`; when it is absent they print the way a browser does.
 */

/** What is being printed. Each type has its own saved printer. */
export type PrintDocumentType = 'bill' | 'kitchen' | 'label' | 'sheet';

export interface PrintPageMm {
  widthMm: number;
  heightMm: number;
}

export type PrintContent =
  /** A PDF from the server; its own page size is used. */
  | { kind: 'pdf'; bytes: Uint8Array }
  /** A finished document with no scripts (barcodes already drawn), with the page it needs. */
  | { kind: 'html'; html: string; page: PrintPageMm };

export interface PrintRequest {
  type: PrintDocumentType;
  content: PrintContent;
  /** Name shown in the Windows print queue. */
  title: string;
  /** Printer chosen for this one print; otherwise the saved one. */
  printer?: string;
}

export type PrintOutcome =
  /** Windows took the job. Not proof of paper: say "sent to", never "printed". */
  | { status: 'sent'; printer: string }
  /** Windows is holding the job until the printer is back. Do not offer Try again. */
  | { status: 'waiting'; printer: string }
  /** Nothing was sent, so trying again cannot print twice. */
  | { status: 'not-sent'; printer: string; reason: string }
  /** The time limit passed: it may have printed, so the user checks the paper first. */
  | { status: 'unknown'; printer: string }
  /** No usable printer is saved for this type; ask the user, save, and send again. */
  | { status: 'needs-printer'; reason: 'not-chosen' | 'missing' | 'virtual'; saved?: string };

export interface PrinterChoice {
  name: string;
  isDefault: boolean;
  /** Writes a file instead of paper (Print to PDF, XPS, OneNote, Fax). */
  isVirtual: boolean;
}

export type PrinterSelection =
  | { kind: 'named'; name: string }
  /** Follows Windows; chosen only on the Printers page. */
  | { kind: 'windows-default' };

export type PrintSettings = Partial<Record<PrintDocumentType, PrinterSelection>>;

export interface DevicePrinting {
  print(request: PrintRequest): Promise<PrintOutcome>;
  printers(): Promise<PrinterChoice[]>;
  settings(): Promise<PrintSettings>;
  /** `null` forgets the choice, so the next print asks again. */
  save(type: PrintDocumentType, selection: PrinterSelection | null): Promise<PrintSettings>;
}
