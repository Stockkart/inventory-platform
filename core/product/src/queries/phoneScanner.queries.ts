import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { isApiError } from '@inventory-platform/api-client';
import { onServerSignal } from '@inventory-platform/session';
import { phoneScannerApi } from '../api/phoneScanner.api';
import type { PhoneScannerPairing } from '../model/phoneScanner.types';
import { productKeys } from './keys';

/** The live stream normally brings a scan at once; this poll is the fallback (spec R3.3). */
export const PHONE_SCANNER_POLL_MS = 10_000;

/** This computer's session in this browser, per shop, so a reload keeps the phone (R1.6). */
interface StoredLink {
  sessionId: string;
  /** Number of the last scan already handed to the page; never handed over twice (R3.2). */
  lastSeq: number;
}

export function phoneScannerStorageKey(shopId: string): string {
  return `sk-phone-scanner:${shopId}`;
}

function readLink(shopId: string | null): StoredLink | null {
  if (!shopId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(phoneScannerStorageKey(shopId));
    const parsed = raw ? (JSON.parse(raw) as Partial<StoredLink>) : null;
    if (parsed && typeof parsed.sessionId === 'string' && typeof parsed.lastSeq === 'number') {
      return { sessionId: parsed.sessionId, lastSeq: parsed.lastSeq };
    }
  } catch {
    // unreadable storage: start without a phone
  }
  return null;
}

function writeLink(shopId: string | null, link: StoredLink | null): void {
  if (!shopId || typeof window === 'undefined') return;
  try {
    if (link) window.localStorage.setItem(phoneScannerStorageKey(shopId), JSON.stringify(link));
    else window.localStorage.removeItem(phoneScannerStorageKey(shopId));
  } catch {
    // private mode or full storage: the session still works until the page reloads
  }
}

/** An open QR / code, and which phone (if any) was connected when it was shown. */
export interface OpenPairing extends PhoneScannerPairing {
  connectedBefore: string | null;
}

export type PhoneScannerState = 'off' | 'waiting' | 'connected';

export interface PhoneScannerLink {
  state: PhoneScannerState;
  /** The QR / code on screen; null once a phone used it. */
  pairing: OpenPairing | null;
  /** End of the session (12 hours after it started). */
  expiresAt: string | null;
  /** Starts a new session (ends this computer's old one) and shows a QR / code. */
  start: () => void;
  /** A new QR / code for this session: "Pair another phone", or the old one ran out. */
  newCode: () => void;
  disconnect: () => void;
  busy: boolean;
  /** Last failed action, worded for the shop. */
  error: string | null;
}

/**
 * Scan & Sell's link to a phone scanner (spec phone-scanner). Reads the session's scans on the
 * live-stream signal and every {@link PHONE_SCANNER_POLL_MS}, and hands each new barcode to
 * `onBarcode` once, in scan order, waiting for one to finish before the next.
 */
export function usePhoneScannerLink(
  shopId: string | null,
  onBarcode: (barcode: string) => Promise<unknown> | void,
): PhoneScannerLink {
  const [link, setLink] = useState<StoredLink | null>(null);
  const [pairing, setPairing] = useState<OpenPairing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastSeqRef = useRef(0);
  const onBarcodeRef = useRef(onBarcode);
  onBarcodeRef.current = onBarcode;
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  // Storage is read after mount (the page is server-rendered) and again for another shop.
  useEffect(() => {
    const stored = readLink(shopId);
    lastSeqRef.current = stored?.lastSeq ?? 0;
    setLink(stored);
    setPairing(null);
  }, [shopId]);

  const saveLink = useCallback(
    (next: StoredLink | null) => {
      lastSeqRef.current = next?.lastSeq ?? 0;
      writeLink(shopId, next);
      setLink(next);
    },
    [shopId],
  );

  const sessionId = link?.sessionId ?? null;
  const scansQuery = useQuery({
    queryKey: productKeys.phoneScannerScans(sessionId ?? ''),
    queryFn: () => phoneScannerApi.scans(sessionId as string, lastSeqRef.current),
    enabled: sessionId != null,
    refetchInterval: PHONE_SCANNER_POLL_MS,
    refetchIntervalInBackground: true,
    retry: false,
  });
  const { data, refetch } = scansQuery;

  useEffect(() => {
    if (!sessionId) return undefined;
    return onServerSignal('PHONE_SCANNER', () => {
      void refetch();
    });
  }, [sessionId, refetch]);

  // A session another computer or the server ended is forgotten here too.
  useEffect(() => {
    const failure = scansQuery.error;
    if (failure && isApiError(failure) && failure.status === 404) {
      saveLink(null);
      setPairing(null);
    }
  }, [scansQuery.error, saveLink]);

  useEffect(() => {
    if (!data || !sessionId || data.sessionId !== sessionId) return;
    if (!data.active) {
      saveLink(null);
      setPairing(null);
      return;
    }
    // A phone connected after this QR / code was shown: it has been used.
    setPairing((open) =>
      open && data.phoneConnectedAt && data.phoneConnectedAt !== open.connectedBefore ? null : open,
    );
    const fresh = data.scans
      .filter((scan) => scan.seq > lastSeqRef.current)
      .sort((a, b) => a.seq - b.seq);
    if (fresh.length === 0) return;
    // Marked as taken before they run, so a read arriving meanwhile cannot hand them over again.
    const newest = fresh[fresh.length - 1].seq;
    lastSeqRef.current = newest;
    writeLink(shopId, { sessionId, lastSeq: newest });
    queueRef.current = queueRef.current.then(async () => {
      for (const scan of fresh) {
        try {
          await onBarcodeRef.current(scan.barcode);
        } catch {
          // the page shows its own error; the next scan still runs
        }
      }
    });
  }, [data, sessionId, shopId, saveLink]);

  const failed = (fallback: string) => (err: unknown) =>
    setError(isApiError(err) && err.message ? err.message : fallback);

  const startMutation = useMutation({
    mutationFn: () => phoneScannerApi.create(link?.sessionId ?? null),
    onMutate: () => setError(null),
    onSuccess: (opened) => {
      saveLink({ sessionId: opened.sessionId, lastSeq: 0 });
      setPairing({ ...opened, connectedBefore: null });
    },
    onError: failed('Could not start the phone scanner. Try again.'),
  });

  const newCodeMutation = useMutation({
    mutationFn: (id: string) => phoneScannerApi.newPairing(id),
    onMutate: () => setError(null),
    onSuccess: (opened) =>
      setPairing({ ...opened, connectedBefore: data?.phoneConnectedAt ?? null }),
    onError: (err) => {
      if (isApiError(err) && err.status === 404) {
        // The session is over: start a new one instead.
        saveLink(null);
        startMutation.mutate();
        return;
      }
      failed('Could not make a new code. Try again.')(err);
    },
  });

  const endMutation = useMutation({
    mutationFn: (id: string) => phoneScannerApi.end(id),
    onMutate: () => setError(null),
    onSuccess: () => {
      saveLink(null);
      setPairing(null);
    },
    onError: failed('Could not disconnect the phone. Try again.'),
  });

  const state: PhoneScannerState = !link
    ? 'off'
    : data?.sessionId === link.sessionId && data.phoneConnected
    ? 'connected'
    : 'waiting';

  return {
    state,
    pairing,
    expiresAt: data?.sessionId === sessionId ? data?.expiresAt ?? null : null,
    start: () => startMutation.mutate(),
    newCode: () => {
      if (sessionId) newCodeMutation.mutate(sessionId);
      else startMutation.mutate();
    },
    disconnect: () => {
      if (sessionId) endMutation.mutate(sessionId);
    },
    busy: startMutation.isPending || newCodeMutation.isPending || endMutation.isPending,
    error,
  };
}
