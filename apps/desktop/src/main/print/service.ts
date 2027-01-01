/**
 * The rules of one print: choose the printer, check it, send once, report honestly. Windows and
 * Electron come in through `PrintPorts`, so these rules run in tests.
 */
import { createHash } from 'node:crypto';
import type {
  PrinterChoice,
  PrintOutcome,
  PrintRequest,
  PrintSettings,
} from '@inventory-platform/device';
import { choosePrinter } from './choose';

export interface PrinterState {
  offline: boolean;
  /** A fault the driver reports (out of paper, door open), in words for the user. */
  problem: string | null;
  /** Document names Windows still holds for this printer. */
  jobs: string[];
}

export interface PrintPorts {
  printers(): Promise<PrinterChoice[]>;
  saved(): PrintSettings;
  state(printer: string): Promise<PrinterState>;
  send(printer: string, request: PrintRequest): Promise<void>;
  /** Pause before looking at the queue again. */
  wait(): Promise<void>;
  timeoutMs: number;
}

const fault = (state: PrinterState) =>
  state.offline ? 'The printer is offline. Check that it is on and connected.' : state.problem;

/** How many looks after sending before a job Windows still holds without a fault counts as "sent". */
const LOOKS_AFTER_SEND = 6;

export function createPrintService(ports: PrintPorts) {
  const running = new Map<string, Promise<PrintOutcome>>();
  const queues = new Map<string, Promise<unknown>>();
  /** Documents Windows was holding when we last looked: key to printer and queue name. */
  const held = new Map<string, { printer: string; title: string }>();

  async function deliver(
    printer: string,
    key: string,
    request: PrintRequest,
  ): Promise<PrintOutcome> {
    const before = await ports.state(printer);
    const waiting = held.get(key);
    if (waiting && before.jobs.includes(waiting.title)) return { status: 'waiting', printer };
    held.delete(key);
    const reason = fault(before);
    if (reason) return { status: 'not-sent', printer, reason };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), ports.timeoutMs);
    });
    try {
      const sent = await Promise.race([ports.send(printer, request), limit]);
      if (sent === 'timeout') return { status: 'unknown', printer };
    } catch (error) {
      return {
        status: 'not-sent',
        printer,
        reason: error instanceof Error ? error.message : String(error),
      };
    } finally {
      clearTimeout(timer);
    }

    for (let look = 0; look < LOOKS_AFTER_SEND; look += 1) {
      await ports.wait();
      const after = await ports.state(printer);
      // Gone from the queue: the printer has it, so the next document need not wait.
      if (!after.jobs.includes(request.title)) break;
      if (fault(after)) {
        held.set(key, { printer, title: request.title });
        return { status: 'waiting', printer };
      }
    }
    return { status: 'sent', printer };
  }

  async function print(request: PrintRequest): Promise<PrintOutcome> {
    const choice = choosePrinter(
      request.printer,
      ports.saved()[request.type],
      await ports.printers(),
    );
    if ('ask' in choice) {
      return { status: 'needs-printer', reason: choice.ask, saved: choice.saved };
    }
    const { printer } = choice;
    // A PDF fetched again differs byte for byte (it carries its creation time), so a PDF is known
    // by its name; a page built here (labels, sheets) by what is on it.
    const body = request.content.kind === 'pdf' ? request.title : request.content.html;
    const key = createHash('sha256')
      .update(`${printer}\0${request.type}\0`)
      .update(body)
      .digest('hex');

    const same = running.get(key);
    if (same) return same;
    const previous = queues.get(printer) ?? Promise.resolve();
    const job = previous.catch(() => undefined).then(() => deliver(printer, key, request));
    queues.set(printer, job);
    running.set(key, job);
    try {
      return await job;
    } finally {
      running.delete(key);
    }
  }

  const pending = new Set<Promise<PrintOutcome>>();
  return {
    print(request: PrintRequest): Promise<PrintOutcome> {
      const job = print(request);
      pending.add(job);
      void job.finally(() => pending.delete(job)).catch(() => undefined);
      return job;
    },
    /** True while a job is being sent: the app must not quit or install an update. */
    busy: () => pending.size > 0,
    /** Resolves when nothing is being sent. */
    idle: async () => {
      await Promise.allSettled([...pending]);
    },
  };
}
