import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cafeStockApi } from '../api/cafe-stock.api';
import { cafeStockKeys } from './keys';
import type { RecordCafeWasteInput, SaveCafeStockCountInput } from '../types/stock';

/** Throwing away moves stock, so an open count sheet and report are stale after it. */
export function useThrowAwayMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RecordCafeWasteInput) => cafeStockApi.throwAway(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cafeStockKeys.all }),
  });
}

/**
 * Sales go on while counting. A line sends the system stock shown when it was typed, so that
 * number must be fresh: reload every 15 s while the tab is visible, never serve it from cache.
 */
export const countSheetQueryOptions = {
  queryKey: cafeStockKeys.sheet(),
  queryFn: () => cafeStockApi.sheet(),
  refetchInterval: 15_000,
  refetchIntervalInBackground: false,
  staleTime: 0,
};

export function useCountSheetQuery() {
  return useQuery(countSheetQueryOptions);
}

export function useStockCountsQuery() {
  return useQuery({ queryKey: cafeStockKeys.counts(), queryFn: () => cafeStockApi.counts() });
}

export function useSaveStockCountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveCafeStockCountInput) => cafeStockApi.saveCount(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cafeStockKeys.all }),
  });
}

/** Per ingredient between two counts (ids); off until both are chosen. */
export function useStockReportQuery(from: string, to: string) {
  return useQuery({
    queryKey: cafeStockKeys.report(from, to),
    queryFn: () => cafeStockApi.report(from, to),
    enabled: Boolean(from && to),
  });
}
