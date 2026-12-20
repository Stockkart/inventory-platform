/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sharePdfOrOpen } from './sharePdfOrOpen';

const blob = new Blob(['%PDF'], { type: 'application/pdf' });
const nav = navigator as unknown as Record<string, unknown>;

function stubShare(share?: unknown, canShare?: unknown) {
  Object.defineProperty(nav, 'share', { value: share, configurable: true });
  Object.defineProperty(nav, 'canShare', { value: canShare, configurable: true });
}

const named = (name: string) => Object.assign(new Error(name), { name });

describe('sharePdfOrOpen', () => {
  const open = vi.fn();

  beforeEach(() => {
    open.mockReset();
  });
  afterEach(() => stubShare(undefined, undefined));

  it('opens on grid and never touches share', async () => {
    const share = vi.fn();
    stubShare(share, () => true);
    const result = await sharePdfOrOpen(blob, 'a.pdf', { layout: 'grid', open });
    expect(result).toEqual({ status: 'opened' });
    expect(open).toHaveBeenCalledWith(blob, 'a.pdf');
    expect(share).not.toHaveBeenCalled();
  });

  it('shares a PDF file on cards', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share, () => true);
    const result = await sharePdfOrOpen(blob, 'a.pdf', { layout: 'cards', open });
    expect(result).toEqual({ status: 'shared' });
    const file = share.mock.calls[0][0].files[0] as File;
    expect([file.name, file.type]).toEqual(['a.pdf', 'application/pdf']);
    expect(open).not.toHaveBeenCalled();
  });

  it('does nothing when the share sheet is closed', async () => {
    stubShare(vi.fn().mockRejectedValue(named('AbortError')), () => true);
    const result = await sharePdfOrOpen(blob, 'a.pdf', { layout: 'cards', open });
    expect(result).toEqual({ status: 'cancelled' });
    expect(open).not.toHaveBeenCalled();
  });

  it('returns needs-tap on an expired tap, and the retry shares once more', async () => {
    const share = vi
      .fn()
      .mockRejectedValueOnce(named('NotAllowedError'))
      .mockResolvedValue(undefined);
    stubShare(share, () => true);
    const result = await sharePdfOrOpen(blob, 'a.pdf', { layout: 'cards', open });
    expect(result.status).toBe('needs-tap');
    if (result.status !== 'needs-tap') return;
    expect(share).toHaveBeenCalledTimes(1);
    expect(await result.share()).toEqual({ status: 'shared' });
    expect(share).toHaveBeenCalledTimes(2);
    expect(open).not.toHaveBeenCalled();
  });

  it('opens when the retry fails too', async () => {
    stubShare(vi.fn().mockRejectedValue(named('NotAllowedError')), () => true);
    const result = await sharePdfOrOpen(blob, 'a.pdf', { layout: 'cards', open });
    if (result.status !== 'needs-tap') throw new Error('expected needs-tap');
    expect(await result.share()).toEqual({ status: 'opened' });
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('opens on any other share error', async () => {
    stubShare(vi.fn().mockRejectedValue(named('DataError')), () => true);
    expect(await sharePdfOrOpen(blob, 'a.pdf', { layout: 'cards', open })).toEqual({
      status: 'opened',
    });
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('opens when share is unsupported', async () => {
    stubShare(undefined, undefined);
    expect(await sharePdfOrOpen(blob, 'a.pdf', { layout: 'cards', open })).toEqual({
      status: 'opened',
    });
  });

  it('opens when canShare refuses files', async () => {
    const share = vi.fn();
    stubShare(share, () => false);
    expect(await sharePdfOrOpen(blob, 'a.pdf', { layout: 'cards', open })).toEqual({
      status: 'opened',
    });
    expect(share).not.toHaveBeenCalled();
  });
});
