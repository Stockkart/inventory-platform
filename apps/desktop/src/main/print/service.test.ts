import { describe, expect, it, vi } from 'vitest';
import { createPrintService, type PrintPorts } from './service';
import type { PrintRequest } from '@inventory-platform/device';

const request: PrintRequest = {
  type: 'bill',
  title: 'INV-1',
  content: { kind: 'pdf', bytes: new Uint8Array([1, 2, 3]) },
};
const ready = { offline: false, problem: null, jobs: [] as string[] };

function ports(over: Partial<PrintPorts> = {}): PrintPorts {
  return {
    printers: async () => [{ name: 'TVS', isDefault: true, isVirtual: false }],
    saved: () => ({ bill: { kind: 'named', name: 'TVS' } }),
    state: async () => ready,
    send: vi.fn(async () => undefined),
    wait: async () => undefined,
    timeoutMs: 1000,
    ...over,
  };
}

describe('print service', () => {
  it('sends to the saved printer', async () => {
    const p = ports();
    expect(await createPrintService(p).print(request)).toEqual({ status: 'sent', printer: 'TVS' });
    expect(p.send).toHaveBeenCalledTimes(1);
  });
  it('asks for a printer and sends nothing when none is saved', async () => {
    const p = ports({ saved: () => ({}) });
    expect(await createPrintService(p).print(request)).toEqual({
      status: 'needs-printer',
      reason: 'not-chosen',
    });
    expect(p.send).not.toHaveBeenCalled();
  });
  it('sends nothing to an offline printer', async () => {
    const p = ports({ state: async () => ({ ...ready, offline: true }) });
    const outcome = await createPrintService(p).print(request);
    expect(outcome.status).toBe('not-sent');
    expect(p.send).not.toHaveBeenCalled();
  });
  it('reports a held job and does not send the same document again while it is held', async () => {
    let sent = false;
    let held = true;
    const send = vi.fn(async () => {
      sent = true;
    });
    const service = createPrintService(
      ports({
        send,
        state: async () =>
          sent && held ? { offline: true, problem: null, jobs: ['INV-1'] } : ready,
      }),
    );
    expect((await service.print(request)).status).toBe('waiting');
    expect((await service.print(request)).status).toBe('waiting');
    expect(send).toHaveBeenCalledTimes(1);
    held = false;
    expect((await service.print(request)).status).toBe('sent');
    expect(send).toHaveBeenCalledTimes(2);
  });
  it('stops looking once the job has left the queue', async () => {
    const jobs = [[], ['INV-1'], []];
    const state = vi.fn(async () => ({ ...ready, jobs: jobs.shift() ?? [] }));
    expect((await createPrintService(ports({ state })).print(request)).status).toBe('sent');
    expect(state).toHaveBeenCalledTimes(3);
  });
  it('still notices a fault that shows only at the last look', async () => {
    let looks = 0;
    const state = async () => {
      looks += 1;
      return looks === 1 ? ready : { ...ready, offline: looks === 7, jobs: ['INV-1'] };
    };
    expect((await createPrintService(ports({ state })).print(request)).status).toBe('waiting');
  });
  it('knows a re-downloaded PDF by its name while Windows holds it', async () => {
    let sent = false;
    const send = vi.fn(async () => {
      sent = true;
    });
    const service = createPrintService(
      ports({
        send,
        state: async () => (sent ? { offline: true, problem: null, jobs: ['INV-1'] } : ready),
      }),
    );
    await service.print(request);
    await service.print({ ...request, content: { kind: 'pdf', bytes: new Uint8Array([7]) } });
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('makes one job from a double press', async () => {
    const p = ports();
    const service = createPrintService(p);
    await Promise.all([service.print(request), service.print(request)]);
    expect(p.send).toHaveBeenCalledTimes(1);
    await service.print(request);
    expect(p.send).toHaveBeenCalledTimes(2);
  });
  it('runs one job at a time on a printer and is busy until they finish', async () => {
    const order: string[] = [];
    const service = createPrintService(
      ports({
        send: async (_printer, r) => {
          order.push(`start ${r.title}`);
          await Promise.resolve();
          order.push(`end ${r.title}`);
        },
      }),
    );
    const both = Promise.all([
      service.print(request),
      service.print({
        ...request,
        title: 'INV-2',
        content: { kind: 'pdf', bytes: new Uint8Array([9]) },
      }),
    ]);
    expect(service.busy()).toBe(true);
    await both;
    expect(order).toEqual(['start INV-1', 'end INV-1', 'start INV-2', 'end INV-2']);
    expect(service.busy()).toBe(false);
  });
  it('says "unknown" when sending passes the time limit', async () => {
    const service = createPrintService(
      ports({ send: () => new Promise(() => undefined), timeoutMs: 5 }),
    );
    expect(await service.print(request)).toEqual({ status: 'unknown', printer: 'TVS' });
  });
  it('says nothing was sent when the page cannot be drawn', async () => {
    const service = createPrintService(
      ports({
        send: async () => {
          throw new Error('bad PDF');
        },
      }),
    );
    expect(await service.print(request)).toEqual({
      status: 'not-sent',
      printer: 'TVS',
      reason: 'bad PDF',
    });
  });
});
