import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import { keyAfter, newKey } from '../lib/idempotencyAttempt';
import { cafeTableKeys, cafeTableOrderKeys } from './keys';
import { outcomeOf } from './outcome';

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

/** Read when the captain picker opens; the list changes rarely, so it is kept for a minute. */
export function useCaptainChoicesQuery() {
  return useQuery({
    queryKey: cafeTableOrderKeys.captains(),
    queryFn: () => cafeTableOrdersApi.captainChoices(),
    staleTime: 60_000,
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

/**
 * Served, or with `undo` "Not served yet", for one guest (cafe-dine-in-ux F3, F4). A press keeps
 * its Idempotency-Key until the server answered, so a retry after a timeout marks nothing twice.
 */
export function useServedMutation() {
  const keys = useRef(new Map<string, string>());
  return useTableOrderAction(async ({ groupId, undo }: { groupId: string; undo?: boolean }) => {
    const scope = `${undo ? 'undo' : 'served'}:${groupId}`;
    const key = keys.current.get(scope) ?? newKey();
    keys.current.set(scope, key);
    try {
      const done = await (undo
        ? cafeTableOrdersApi.notServed(groupId, key)
        : cafeTableOrdersApi.served(groupId, key));
      keys.current.delete(scope);
      return done;
    } catch (error) {
      if (!keyAfter(outcomeOf(error), key)) keys.current.delete(scope);
      throw error;
    }
  });
}

export function useTableOrderKotMutation() {
  return useTableOrderAction((orderId: string) => cafeTableOrdersApi.kot(orderId));
}
