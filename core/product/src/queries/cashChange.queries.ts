import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { cartApi } from '../api/cart.api';
import type { CashChangeResponse } from '../model/types';
import { productKeys } from './keys';

/** Long enough that typing 1550 asks once, short enough to feel live. */
const DEBOUNCE_MS = 300;

/**
 * The change to hand back for the cash due and what the customer handed over. The API works it out
 * (and refuses what completion would refuse); nothing is computed here. Only runs once an amount is
 * typed, and the sale never waits on it.
 */
export function useCashChangePreview(cashDue: number, cashReceived: number | null) {
  const [settled, setSettled] = useState(cashReceived);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(cashReceived), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [cashReceived]);

  const enabled = settled != null && settled > 0 && cashDue > 0;
  return useQuery<CashChangeResponse>({
    queryKey: productKeys.cashChange(cashDue, settled),
    queryFn: () => cartApi.previewCashChange({ cashDue, cashReceived: settled as number }),
    enabled,
    retry: false,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}
