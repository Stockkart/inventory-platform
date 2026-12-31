import { describe, expect, it, vi } from 'vitest';
import type { IpcMain } from 'electron';
import { guardIpc, REFUSED_SENDER } from './ipc';

const SITE = 'https://stockkart.co.in';

type Listener = (event: unknown, ...args: unknown[]) => unknown;

function fakeIpcMain() {
  const handlers = new Map<string, Listener>();
  const listeners = new Map<string, Listener>();
  const ipcMain = {
    handle: vi.fn((channel: string, fn: Listener) => handlers.set(channel, fn)),
    on: vi.fn((channel: string, fn: Listener) => {
      listeners.set(channel, fn);
      return ipcMain;
    }),
  };
  return {
    ipcMain: ipcMain as unknown as IpcMain,
    invoke: (channel: string, senderFrame: unknown, ...args: unknown[]) =>
      handlers.get(channel)?.({ senderFrame }, ...args),
    send: (channel: string, senderFrame: unknown, ...args: unknown[]) =>
      listeners.get(channel)?.({ senderFrame }, ...args),
  };
}

const top = { origin: SITE, parent: null };

describe('guardIpc (L2: main checks the sender of every message)', () => {
  it('passes messages from the website top frame to the handler', async () => {
    const fake = fakeIpcMain();
    const guarded = guardIpc(fake.ipcMain, SITE);
    const handler = vi.fn(() => 'printers');
    const listener = vi.fn();
    guarded.handle('print:printers', handler);
    guarded.on('update:install', listener);

    expect(await fake.invoke('print:printers', top, 'a')).toBe('printers');
    expect(handler).toHaveBeenCalledWith({ senderFrame: top }, 'a');
    fake.send('update:install', top);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('refuses every other sender before the handler runs', () => {
    const fake = fakeIpcMain();
    const refused = vi.fn();
    const guarded = guardIpc(fake.ipcMain, SITE, refused);
    const handler = vi.fn();
    const listener = vi.fn();
    guarded.handle('print:job', handler);
    guarded.on('update:install', listener);

    const senders = [
      { origin: 'https://evil.example', parent: null },
      { origin: 'https://stockkart.co.in.evil.example', parent: null },
      { origin: SITE, parent: top }, // a same-site subframe
      { origin: 'https://checkout.razorpay.com', parent: top },
      { origin: 'null', parent: null }, // the offline page (data:)
      { origin: 'http://localhost:4352', parent: null },
      null, // the frame has gone away
    ];
    for (const sender of senders) {
      expect(() => fake.invoke('print:job', sender, {}), JSON.stringify(sender)).toThrow(
        REFUSED_SENDER,
      );
      fake.send('update:install', sender);
    }
    expect(handler).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
    expect(refused).toHaveBeenCalledTimes(senders.length * 2);
  });
});
