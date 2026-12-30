import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@inventory-platform/api-client';
import { dispatchServerSignal } from '@inventory-platform/session';
import type { PhoneScannerScans } from '../../model/phoneScanner.types';

import { phoneScannerStorageKey, usePhoneScannerLink } from '../../queries/phoneScanner.queries';
const api = vi.hoisted(() => ({
  create: vi.fn(),
  newPairing: vi.fn(),
  scans: vi.fn(),
  end: vi.fn(),
}));
vi.mock('../../api/phoneScanner.api', () => ({ phoneScannerApi: api }));

const SHOP = 'shop-1';

function scansResponse(over: Partial<PhoneScannerScans> = {}): PhoneScannerScans {
  return {
    sessionId: 's-1',
    active: true,
    phoneConnected: true,
    phoneConnectedAt: '2026-12-20T04:00:00Z',
    expiresAt: '2026-12-20T16:00:00Z',
    pairExpiresAt: null,
    lastSeq: 0,
    scans: [],
    ...over,
  };
}

function scan(seq: number, barcode: string) {
  return { seq, barcode, productName: null, at: '2026-12-20T04:00:00Z' };
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('usePhoneScannerLink', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.values(api).forEach((fn) => fn.mockReset());
  });
  afterEach(() => {
    window.localStorage.clear();
  });

  it('starts a session, then hands each scan over once and in order', async () => {
    api.create.mockResolvedValue({
      sessionId: 's-1',
      pairUrl: 'https://stockkart.co.in/m/scan#p=secret',
      pairCode: '123456',
      pairExpiresAt: '2026-12-20T04:10:00Z',
      expiresAt: '2026-12-20T16:00:00Z',
    });
    api.scans.mockResolvedValue(scansResponse({ phoneConnected: false, phoneConnectedAt: null }));
    const seen: string[] = [];
    const onBarcode = vi.fn(async (code: string) => {
      seen.push(code);
    });
    const { result } = renderHook(() => usePhoneScannerLink(SHOP, onBarcode), { wrapper });
    expect(result.current.state).toBe('off');

    act(() => result.current.start());
    await waitFor(() => expect(result.current.pairing?.pairCode).toBe('123456'));
    expect(api.create).toHaveBeenCalledWith(null);
    await waitFor(() => expect(result.current.state).toBe('waiting'));

    // The phone connects and sends two scans, delivered out of order in the response.
    api.scans.mockResolvedValue(
      scansResponse({ lastSeq: 2, scans: [scan(2, 'BBB'), scan(1, 'AAA')] }),
    );
    act(() => dispatchServerSignal('PHONE_SCANNER'));
    await waitFor(() => expect(seen).toEqual(['AAA', 'BBB']));
    expect(result.current.state).toBe('connected');
    // The QR / code was used by the phone: it is no longer shown.
    expect(result.current.pairing).toBeNull();
    expect(api.scans).toHaveBeenLastCalledWith('s-1', 0);

    // Read again with the same scans in the answer: nothing is handed over twice.
    act(() => dispatchServerSignal('PHONE_SCANNER'));
    await waitFor(() => expect(api.scans).toHaveBeenLastCalledWith('s-1', 2));
    expect(onBarcode).toHaveBeenCalledTimes(2);
    expect(JSON.parse(window.localStorage.getItem(phoneScannerStorageKey(SHOP)) ?? '{}')).toEqual({
      sessionId: 's-1',
      lastSeq: 2,
    });
  });

  it('after a reload carries on from the last scan it handed over', async () => {
    window.localStorage.setItem(
      phoneScannerStorageKey(SHOP),
      JSON.stringify({ sessionId: 's-1', lastSeq: 4 }),
    );
    api.scans.mockResolvedValue(
      scansResponse({ lastSeq: 5, scans: [scan(4, 'OLD'), scan(5, 'NEW')] }),
    );
    const onBarcode = vi.fn();
    const { result } = renderHook(() => usePhoneScannerLink(SHOP, onBarcode), { wrapper });
    await waitFor(() => expect(onBarcode).toHaveBeenCalledWith('NEW'));
    expect(onBarcode).toHaveBeenCalledTimes(1);
    expect(api.scans).toHaveBeenCalledWith('s-1', 4);
    expect(result.current.state).toBe('connected');
  });

  it('forgets a session that has ended or no longer exists', async () => {
    window.localStorage.setItem(
      phoneScannerStorageKey(SHOP),
      JSON.stringify({ sessionId: 's-1', lastSeq: 0 }),
    );
    api.scans.mockResolvedValue(scansResponse({ active: false }));
    const { result } = renderHook(() => usePhoneScannerLink(SHOP, vi.fn()), { wrapper });
    await waitFor(() => expect(api.scans).toHaveBeenCalled());
    await waitFor(() => expect(result.current.state).toBe('off'));
    expect(window.localStorage.getItem(phoneScannerStorageKey(SHOP))).toBeNull();

    window.localStorage.setItem(
      phoneScannerStorageKey('shop-2'),
      JSON.stringify({ sessionId: 's-9', lastSeq: 0 }),
    );
    api.scans.mockRejectedValue(new ApiError('gone', { status: 404 }));
    const other = renderHook(() => usePhoneScannerLink('shop-2', vi.fn()), { wrapper });
    await waitFor(() => expect(other.result.current.state).toBe('off'));
    expect(window.localStorage.getItem(phoneScannerStorageKey('shop-2'))).toBeNull();
  });

  it('a new session replaces the old one, and disconnect ends it', async () => {
    window.localStorage.setItem(
      phoneScannerStorageKey(SHOP),
      JSON.stringify({ sessionId: 's-old', lastSeq: 3 }),
    );
    api.scans.mockResolvedValue(scansResponse({ sessionId: 's-old' }));
    api.create.mockResolvedValue({
      sessionId: 's-new',
      pairUrl: 'https://x/m/scan#p=1',
      pairCode: '654321',
      pairExpiresAt: '2026-12-20T04:10:00Z',
      expiresAt: '2026-12-20T16:00:00Z',
    });
    api.end.mockResolvedValue(undefined);
    const { result } = renderHook(() => usePhoneScannerLink(SHOP, vi.fn()), { wrapper });
    await waitFor(() => expect(result.current.state).toBe('connected'));
    act(() => result.current.start());
    await waitFor(() => expect(api.create).toHaveBeenCalledWith('s-old'));
    await waitFor(() => expect(result.current.pairing?.sessionId).toBe('s-new'));

    act(() => result.current.disconnect());
    await waitFor(() => expect(api.end).toHaveBeenCalledWith('s-new'));
    await waitFor(() => expect(result.current.state).toBe('off'));
  });
});
