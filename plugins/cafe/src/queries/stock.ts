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

export function useCountSheetQuery() {
  return useQuery({ queryKey: cafeStockKeys.sheet(), queryFn: () => cafeStockApi.sheet() });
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
