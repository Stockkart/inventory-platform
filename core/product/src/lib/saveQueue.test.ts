import { describe, expect, it } from 'vitest';
import { createSaveQueue } from './saveQueue';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
const settle = () => new Promise((r) => setTimeout(r));

describe('createSaveQueue', () => {
  it('runs a save made during another one after it, and does not drop it', async () => {
    const queue = createSaveQueue();
    const first = deferred();
    const log: string[] = [];
    void queue.run(async () => {
      log.push('first');
      await first.promise;
      log.push('first done');
    });
    const second = queue.run(async () => {
      log.push('second');
      return 'saved';
    });
    await settle();
    expect(log).toEqual(['first']);
    first.resolve();
    await expect(second).resolves.toBe('saved');
    expect(log).toEqual(['first', 'first done', 'second']);
  });

  it('flush waits for saves added while it waits', async () => {
    const queue = createSaveQueue();
    const first = deferred();
    const later = deferred();
    void queue.run(() => first.promise);
    let flushed: boolean | undefined;
    void queue.flush().then((ok) => (flushed = ok));
    void queue.run(() => later.promise);
    first.resolve();
    await settle();
    expect(flushed).toBeUndefined();
    later.resolve();
    await settle();
    expect(flushed).toBe(true);
  });

  it('goes on after a failure, and flush reports a last save that failed, once', async () => {
    const queue = createSaveQueue();
    await expect(queue.run(() => Promise.reject(new Error('no')))).rejects.toThrow('no');
    expect(await queue.flush()).toBe(false);
    expect(await queue.flush()).toBe(true);
    await expect(queue.run(async () => 1)).resolves.toBe(1);
  });

  it('flush reports a failure during the wait even when a later save worked', async () => {
    const queue = createSaveQueue();
    const item = deferred();
    queue.run(() => item.promise).catch(() => undefined);
    void queue.run(async () => 'customer');
    const flushed = queue.flush();
    item.reject(new Error('out of stock'));
    expect(await flushed).toBe(false);
  });

  it('forgets an earlier failure once a later save worked', async () => {
    const queue = createSaveQueue();
    await queue.run(() => Promise.reject(new Error('no'))).catch(() => undefined);
    await queue.run(async () => 1);
    expect(await queue.flush()).toBe(true);
  });
});
