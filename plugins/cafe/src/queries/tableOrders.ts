import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import { cafeTableKeys, cafeTableOrderKeys } from './keys';

/** How often the queue is read. shortcut: polling; move to the notification stream if load needs it. */
export const QUEUE_POLL_MS = 5000;

export function useTableOrderQueueQuery() {
  return useQuery({
    queryKey: cafeTableOrderKeys.queue(),
    queryFn: () => cafeTableOrdersApi.queue(),
    refetchInterval: QUEUE_POLL_MS,
  });
}

/** Open sessions: the Move/Merge targets, read only while that dialog is open. */
export function useTableGroupsQuery(enabled: boolean) {
  return useQuery({
    queryKey: cafeTableOrderKeys.groups(),
    queryFn: () => cafeTableOrdersApi.groups(),
    enabled,
    refetchInterval: QUEUE_POLL_MS,
  });
}

/** Sent orders: cooking and delivered. */
export function useTableOrderKitchenQuery() {
  return useQuery({
    queryKey: cafeTableOrderKeys.kitchen(),
    queryFn: () => cafeTableOrdersApi.kitchen(),
    refetchInterval: QUEUE_POLL_MS,
  });
}

/** Read when the captain dialog opens. */
export function useCaptainsQuery() {
  return useQuery({
    queryKey: cafeTableOrderKeys.captains(),
    queryFn: () => cafeTableOrdersApi.captains(),
  });
}

/** Any cashier action: run it, then re-read the queue and the board (the server owns every amount and status). */
export function useTableOrderAction<TVariables, TData = unknown>(
  action: (variables: TVariables) => Promise<TData>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: cafeTableOrderKeys.all }),
        queryClient.invalidateQueries({ queryKey: cafeTableKeys.board() }),
      ]),
  });
}

export function useTableOrderKotMutation() {
  return useTableOrderAction((orderId: string) => cafeTableOrdersApi.kot(orderId));
}
