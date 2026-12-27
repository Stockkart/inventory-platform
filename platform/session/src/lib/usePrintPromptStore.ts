import { create } from 'zustand';
import type { PrintDocumentType, PrinterSelection } from '@inventory-platform/device';

export interface PrintQuestion {
  type: PrintDocumentType;
  reason: 'not-chosen' | 'missing' | 'virtual';
  /** Name of the saved printer that is no longer there. */
  saved?: string;
}

interface PrintPromptState {
  question: PrintQuestion | null;
  /** Shows the "which printer?" box; resolves with the answer, or `null` on Cancel. */
  ask(question: PrintQuestion): Promise<PrinterSelection | null>;
  answer(selection: PrinterSelection | null): void;
}

let resolve: ((selection: PrinterSelection | null) => void) | null = null;
let last: Promise<unknown> = Promise.resolve();

export const usePrintPromptStore = create<PrintPromptState>((set) => ({
  question: null,
  ask(question) {
    // One box at a time: a second document waits for the first answer.
    const next = last.then(
      () =>
        new Promise<PrinterSelection | null>((done) => {
          resolve = done;
          set({ question });
        }),
    );
    last = next;
    return next;
  },
  answer(selection) {
    set({ question: null });
    resolve?.(selection);
    resolve = null;
  },
}));
