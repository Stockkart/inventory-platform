import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cartApi } from '../api/cart.api';
import type { CashChangeResponse } from '../model/types';
import { productKeys } from './keys';

/** Long enough that typing 1550 asks once, short enough to feel live. */
const DEBOUNCE_MS = 300;

/**
 * The change to hand back for the cash due and what the customer handed over. The API works it out
 * (and refuses what completion would refuse); nothing is computed here. Only runs once an amount is
 * typed, and the sale never waits on it. `waiting` is true from the keystroke until the answer for
 * exactly that amount is in, so the caller never shows the answer to an earlier amount.
 */
export function useCashChangePreview(cashDue: number, cashReceived: number | null) {
  const [settled, setSettled] = useState(cashReceived);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(cashReceived), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [cashReceived]);

  const enabled = settled != null && settled > 0 && cashDue > 0;
  const query = useQuery<CashChangeResponse>({
    queryKey: productKeys.cashChange(cashDue, settled),
    queryFn: () => cartApi.previewCashChange({ cashDue, cashReceived: settled as number }),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
  const waiting =
    cashReceived != null && cashReceived > 0 && (settled !== cashReceived || query.isFetching);
  return {
    data: waiting ? undefined : query.data,
    error: waiting ? null : query.error,
    isError: !waiting && query.isError,
    waiting,
  };
}
