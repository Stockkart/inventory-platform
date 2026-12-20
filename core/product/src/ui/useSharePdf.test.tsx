/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { Button } from '@inventory-platform/ui-kit';
import { useSharePdf } from './useSharePdf';

const sharePdf = vi.hoisted(() => vi.fn());
vi.mock('../lib/printDocument', () => ({ sharePdf }));

function stubLayout(cards: boolean) {
  window.matchMedia = vi.fn(
    () =>
      ({
        matches: cards,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      } as unknown as MediaQueryList),
  );
}

const blob = new Blob(['%PDF']);

describe('useSharePdf', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('labels by layout', () => {
    stubLayout(false);
    expect(renderHook(() => useSharePdf(vi.fn())).result.current).toMatchObject({
      pdfLabel: 'Generate PDF',
      previewLabel: 'Preview PDF',
    });
    cleanup();
    stubLayout(true);
    expect(renderHook(() => useSharePdf(vi.fn())).result.current).toMatchObject({
      pdfLabel: 'Share / Print PDF',
      previewLabel: 'Share / Print PDF',
    });
  });

  it('calls onDone after a finished share', async () => {
    stubLayout(true);
    sharePdf.mockResolvedValue({ status: 'shared' });
    const onDone = vi.fn();
    const { result } = renderHook(() => useSharePdf(onDone));
    await act(() => result.current.share(blob, 'a.pdf'));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(result.current.tapToShare).toBeNull();
  });

  it('holds a needs-tap share behind a button that runs it once', async () => {
    stubLayout(true);
    const retry = vi.fn().mockResolvedValue({ status: 'shared' });
    sharePdf.mockResolvedValue({ status: 'needs-tap', share: retry });
    const onDone = vi.fn();
    const Probe = () => {
      const s = useSharePdf(onDone);
      return (
        <>
          <Button onClick={() => void s.share(blob, 'a.pdf')}>go</Button>
          {s.tapToShare}
        </>
      );
    };
    render(<Probe />);
    fireEvent.click(screen.getByText('go'));
    fireEvent.click(await screen.findByRole('button', { name: 'Tap to share' }));
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Tap to share' })).toBeNull();
  });

  it('drops a held share when the modal closes', async () => {
    stubLayout(true);
    sharePdf.mockResolvedValue({ status: 'needs-tap', share: vi.fn() });
    const { result, rerender } = renderHook(({ open }) => useSharePdf(vi.fn(), open), {
      initialProps: { open: true },
    });
    await act(() => result.current.share(blob, 'a.pdf'));
    expect(result.current.tapToShare).not.toBeNull();
    rerender({ open: false });
    expect(result.current.tapToShare).toBeNull();
    rerender({ open: true });
    expect(result.current.tapToShare).toBeNull();
  });
});
