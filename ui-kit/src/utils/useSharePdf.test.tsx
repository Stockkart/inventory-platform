import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setEntryLayout } from './entryLayout';
import { useSharePdf } from './useSharePdf';

const blob = new Blob(['x'], { type: 'application/pdf' });

// jsdom's DOMException is not an Error in this realm; real browsers' is.
const named = (name: string) => Object.assign(new Error(name), { name });

function stubShare(share: () => Promise<void>) {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
}

describe('useSharePdf', () => {
  beforeEach(() => setEntryLayout('cards'));
  afterEach(() => {
    setEntryLayout(null);
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'canShare');
  });

  it('shows nothing after a successful share', async () => {
    stubShare(() => Promise.resolve());
    const { result } = renderHook(() => useSharePdf(vi.fn()));
    let r: unknown;
    await act(async () => {
      r = await result.current.sharePdf(blob, 'a.pdf');
    });
    expect(r).toMatchObject({ status: 'shared' });
    expect(result.current.pendingShare).toBeNull();
  });

  it('shows nothing when the sheet is cancelled', async () => {
    stubShare(() => Promise.reject(named('AbortError')));
    const open = vi.fn();
    const { result } = renderHook(() => useSharePdf(open));
    let r: unknown;
    await act(async () => {
      r = await result.current.sharePdf(blob, 'a.pdf');
    });
    expect(r).toMatchObject({ status: 'cancelled' });
    expect(result.current.pendingShare).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it('opens on the grid layout and shows nothing', async () => {
    setEntryLayout('grid');
    const open = vi.fn();
    const { result } = renderHook(() => useSharePdf(open));
    await act(() => result.current.sharePdf(blob, 'a.pdf'));
    expect(open).toHaveBeenCalledWith(blob, 'a.pdf');
    expect(result.current.pendingShare).toBeNull();
  });

  it('needs-tap renders a button that retries once and clears', async () => {
    const share = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(named('NotAllowedError'))
      .mockResolvedValueOnce(undefined);
    stubShare(share);
    const { result } = renderHook(() => useSharePdf(vi.fn()));
    await act(() => result.current.sharePdf(blob, 'a.pdf'));
    render(<>{result.current.pendingShare}</>);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tap to share' }));
    });
    expect(share).toHaveBeenCalledTimes(2);
  });

  it('clears the held share after the tap', async () => {
    stubShare(vi.fn().mockRejectedValueOnce(named('NotAllowedError')));
    const { result } = renderHook(() => useSharePdf(vi.fn()));
    await act(() => result.current.sharePdf(blob, 'a.pdf'));
    const { rerender } = render(<>{result.current.pendingShare}</>);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tap to share' }));
    });
    rerender(<>{result.current.pendingShare}</>);
    expect(screen.queryByRole('button', { name: 'Tap to share' })).toBeNull();
  });
});
