// Feature: guided-tour, R2/R3: the registry a page declares its tour in.
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  guideTarget,
  onPageGuideStartRequest,
  requestPageGuideStart,
  resetPageGuidesForTests,
  useActivePageGuide,
  usePageGuide,
  type PageGuide,
} from '@inventory-platform/routing';

afterEach(() => {
  cleanup();
  resetPageGuidesForTests();
});

const STEPS = [{ target: guideTarget('demo.one'), title: 'One', body: 'First.' }];

function Page({ guide }: { guide: PageGuide | null }) {
  usePageGuide(guide);
  return null;
}

describe('pageGuides', () => {
  it('guideTarget gives the selector of a data-guide mark', () => {
    expect(guideTarget('scan-sell.search')).toBe('[data-guide="scan-sell.search"]');
  });

  it('a page with a guide is the active one while it is mounted', () => {
    const active = renderHook(() => useActivePageGuide());
    expect(active.result.current).toBeNull();

    const page = render(<Page guide={{ id: 'demo', steps: STEPS }} />);
    expect(active.result.current?.id).toBe('demo');
    expect(active.result.current?.ready).toBe(true);
    expect(active.result.current?.steps()).toEqual(STEPS);
    // defaults: may start, nowhere special to put the cursor
    expect(active.result.current?.canAutoStart()).toBe(true);
    expect(active.result.current?.returnFocusTo()).toBeNull();

    page.unmount();
    expect(active.result.current).toBeNull();
  });

  it('a page state without a guide registers nothing', () => {
    const active = renderHook(() => useActivePageGuide());
    const page = render(<Page guide={null} />);
    expect(active.result.current).toBeNull();

    page.rerender(<Page guide={{ id: 'demo', steps: STEPS }} />);
    expect(active.result.current?.id).toBe('demo');
    page.rerender(<Page guide={null} />);
    expect(active.result.current).toBeNull();
  });

  it('reads the latest page state without registering again', () => {
    const active = renderHook(() => useActivePageGuide());
    let items = 0;
    const page = render(
      <Page guide={{ id: 'demo', steps: STEPS, canAutoStart: () => items === 0 }} />,
    );
    const first = active.result.current;
    expect(first?.canAutoStart()).toBe(true);

    items = 2;
    page.rerender(<Page guide={{ id: 'demo', steps: STEPS, canAutoStart: () => items === 0 }} />);

    // same registration (the host's one attempt per visit is not repeated), fresh answer
    expect(active.result.current).toBe(first);
    expect(active.result.current?.canAutoStart()).toBe(false);
  });

  it('registers again when the page becomes ready', () => {
    const active = renderHook(() => useActivePageGuide());
    const page = render(<Page guide={{ id: 'demo', steps: STEPS, ready: false }} />);
    const loading = active.result.current;
    expect(loading?.ready).toBe(false);

    page.rerender(<Page guide={{ id: 'demo', steps: STEPS, ready: true }} />);

    expect(active.result.current?.ready).toBe(true);
    expect(active.result.current).not.toBe(loading);
  });

  it('a start request reaches the host until it stops listening', () => {
    const host = vi.fn();
    const stop = onPageGuideStartRequest(host);

    act(() => requestPageGuideStart());
    expect(host).toHaveBeenCalledTimes(1);

    stop();
    act(() => requestPageGuideStart());
    expect(host).toHaveBeenCalledTimes(1);
  });
});
