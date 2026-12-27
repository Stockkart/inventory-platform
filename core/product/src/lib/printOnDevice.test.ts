import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installDevice, type DevicePrinting, type PrintOutcome } from '@inventory-platform/device';
import { useNotify, usePrintPromptStore } from '@inventory-platform/session';
import { printOnDevice } from './printOnDevice';

const request = {
  type: 'bill' as const,
  title: 'INV-1',
  content: { kind: 'pdf' as const, bytes: new Uint8Array([1]) },
};

function install(...outcomes: PrintOutcome[]) {
  const printing = {
    print: vi.fn(async () => outcomes.shift() as PrintOutcome),
    save: vi.fn(async () => ({})),
    printers: vi.fn(async () => []),
    settings: vi.fn(async () => ({})),
  } satisfies DevicePrinting;
  installDevice({
    host: 'desktop',
    version: '1',
    canCapture: () => true,
    externalSignIn: false,
    printing,
  });
  return printing;
}

describe('printOnDevice', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('says which printer it was sent to, never "printed"', async () => {
    const success = vi.spyOn(useNotify, 'success').mockImplementation(() => undefined as never);
    install({ status: 'sent', printer: 'TVS' });
    await printOnDevice(request);
    expect(success).toHaveBeenCalledWith('Sent to TVS');
  });

  it('asks once, saves the answer and prints', async () => {
    vi.spyOn(useNotify, 'success').mockImplementation(() => undefined as never);
    const printing = install(
      { status: 'needs-printer', reason: 'not-chosen' },
      { status: 'sent', printer: 'TVS' },
    );
    const done = printOnDevice(request);
    await vi.waitFor(() => expect(usePrintPromptStore.getState().question?.type).toBe('bill'));
    usePrintPromptStore.getState().answer({ kind: 'named', name: 'TVS' });
    await done;
    expect(printing.save).toHaveBeenCalledWith('bill', { kind: 'named', name: 'TVS' });
    expect(printing.print).toHaveBeenCalledTimes(2);
  });

  it('rejects when no printer is chosen, so a ticket is not marked printed', async () => {
    install({ status: 'needs-printer', reason: 'not-chosen' });
    const done = printOnDevice(request);
    const failed = expect(done).rejects.toThrow('no printer was chosen');
    await vi.waitFor(() => expect(usePrintPromptStore.getState().question).not.toBeNull());
    usePrintPromptStore.getState().answer(null);
    await failed;
  });

  it.each([
    [{ status: 'waiting', printer: 'TVS' }, 'Waiting in Windows'],
    [{ status: 'not-sent', printer: 'TVS', reason: 'The printer is offline.' }, 'offline'],
    [{ status: 'unknown', printer: 'TVS' }, 'Check the paper'],
  ] as [PrintOutcome, string][])('rejects on %o', async (outcome, message) => {
    install(outcome);
    await expect(printOnDevice(request)).rejects.toThrow(message);
  });
});
