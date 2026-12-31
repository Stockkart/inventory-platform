import { useRef } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { cafeKotApi } from '../api/cafe-kot.api';
import { cafeKotKeys } from './keys';
import { keyAfter, newKey } from '../lib/idempotencyAttempt';
import { clearPunchKey, readPunchKey, writePunchKey } from '../lib/punchKeyStore';
import type { CafeCounterWaiting, CafeKot, CafeOrderType } from '../types/kot';
import { outcomeOf } from './outcome';

/**
 * Runs a mutation whose request carries a non-blank Idempotency-Key that must survive one
 * attempt exactly: every call to `mutate()` while that attempt is unsettled (including a
 * caller-driven retry after a server or network error) resends the same key, so a retry can
 * never repeat the effect twice. A success or a 4xx settles the attempt and drops the key,
 * so whatever happens next gets a fresh one — see `keyAfter` in `lib/idempotencyAttempt.ts`
 * for the retention rule itself.
 *
 * The key, and the variables the request was made with, are written to `sessionStorage`
 * (`lib/punchKeyStore.ts`) keyed by `scopeId`, *before* the request goes out, and removed
 * once it settles. A ref alone is not enough: the
 * component driving this can remount when `scopeId` changes and is destroyed by a reload, so
 * a request whose response never arrived would leave the server holding an effect (tickets
 * punched or reprinted) that the client can no longer reach — press the button again and the
 * server, correctly, finds nothing new to do, while nothing has printed. Replaying the
 * parked key makes the server replay its answer instead — which is what `CafeKotBar`'s
 * resume effect does on mount, using the parked variables as the request body.
 *
 * Shared by `usePunchMutation` and `useReprintKotMutation` — one scope id (a cart or a
 * ticket) per caller, one request shape per caller.
 */
function useIdempotentMutation<TData, TVariables>(
  scopeId: string,
  request: (idempotencyKey: string, variables: TVariables) => Promise<TData>,
): UseMutationResult<TData, unknown, TVariables, { scopeId: string }> {
  // Stamped with the scope it belongs to: one hook instance outlives a `scopeId` change
  // (the Sell screen rebinds it as the cashier switches carts or opens a quotation), and a
  // key retained after a server error must never be carried onto a different cart's punch.
  const keyRef = useRef<{ scopeId: string; key: string } | null>(null);
  const keyFor = (id: string) => (keyRef.current?.scopeId === id ? keyRef.current.key : null);

  return useMutation<TData, unknown, TVariables, { scopeId: string }>({
    // The scope the request goes out under, captured at `mutate()` time and handed to
    // `onSettled` as its context. `onSettled` runs from whichever render is current when the
    // response lands, and `scopeId` in that closure is whatever cart is selected by then —
    // not necessarily the one that was punched. Settling against the current render's scope
    // cleared the wrong cart's parked key (stranding its round for good) and left the punched
    // cart's key parked even on success, which the next mount then replays as a phantom
    // resume.
    onMutate: () => ({ scopeId }),
    mutationFn: (variables: TVariables) => {
      const key = keyFor(scopeId) ?? readPunchKey(scopeId) ?? newKey();
      keyRef.current = { scopeId, key };
      // Parked before the request, not after: the case this exists for is the response
      // that never comes back. The variables ride along because replaying the key needs
      // the same request body, and after a reload nothing else remembers it.
      writePunchKey(scopeId, key, variables);
      return request(key, variables);
    },
    onSettled: (_data, error, variables, context) => {
      // `context` first; `keyRef` is the fallback for the one path that reaches `onSettled`
      // without an `onMutate` context (a mutation rejected before it was dispatched).
      const settledScopeId = context?.scopeId ?? keyRef.current?.scopeId ?? scopeId;
      const outcome = error ? outcomeOf(error) : 'SUCCESS';
      const current = keyFor(settledScopeId);
      const retained = current ? keyAfter(outcome, current) : null;
      keyRef.current = retained ? { scopeId: settledScopeId, key: retained } : null;
      if (retained) {
        writePunchKey(settledScopeId, retained, variables);
      } else {
        clearPunchKey(settledScopeId);
      }
    },
  });
}

/** Parked with the key, so a replay asks for the same type the cashier chose. */
export interface PunchVariables {
  orderType: CafeOrderType;
}

/**
 * Punches the pending round on `purchaseId` to the kitchen, resolving with the tickets the
 * server created (an empty list when the kitchen already has everything — a legitimate
 * no-op, not a failure).
 *
 * Sends no lines, only what the round is for: the server derives the delta. Requires the parked-key discipline
 * of `useIdempotentMutation` — a punch whose response is lost must replay the exact key the
 * server already saw, or the tickets it created become unreachable and nothing ever prints.
 */
export function usePunchMutation(
  purchaseId: string,
): UseMutationResult<CafeKot[], unknown, PunchVariables | void> {
  return useIdempotentMutation<CafeKot[], PunchVariables | void>(purchaseId, (key, variables) =>
    cafeKotApi.punch(purchaseId, key, variables?.orderType ?? 'DINE_IN'),
  );
}

/**
 * Reprints ticket `kotId`, resolving to the stamped slip itself. Creates no new ticket.
 *
 * The PDF comes back from the reprint call rather than from a following `getKotPdf`,
 * because only this render carries the REPRINT stamp — an unstamped slip for food already
 * being made reads to a cook as a second order.
 */
export function useReprintKotMutation(kotId: string): UseMutationResult<Blob, unknown, void> {
  return useIdempotentMutation<Blob, void>(kotId, (key) => cafeKotApi.reprint(kotId, key));
}

/**
 * Every ticket this bill has already sent to the kitchen, newest first.
 *
 * This exists because `CafeKotBar`'s own ticket list is component state: it dies when the bar
 * unmounts, which happens every time the cashier switches carts or reloads. Without a server
 * read, a slip lost in the kitchen has no way back — pressing Print KOT again correctly sends
 * nothing, because the cart owes the kitchen nothing.
 *
 * Disabled without a `purchaseId`: a bill that does not exist yet has no rounds, and asking
 * would be a request for every ticket in the shop.
 */
export function useBillKotsQuery(purchaseId: string | null): UseQueryResult<CafeKot[], unknown> {
  return useQuery<CafeKot[], unknown>({
    queryKey: cafeKotKeys.billKots(purchaseId ?? ''),
    queryFn: () => cafeKotApi.listBillKots(purchaseId as string),
    enabled: Boolean(purchaseId),
    // A round the cashier punched seconds ago must appear here, so this is not cached across
    // the gesture that would make it stale.
    staleTime: 0,
  });
}

/** The counter's paid tokens waiting for food (I8), read again every 20 seconds. */
export function useCounterWaitingQuery(
  enabled = true,
): UseQueryResult<CafeCounterWaiting[], unknown> {
  return useQuery<CafeCounterWaiting[], unknown>({
    queryKey: cafeKotKeys.counterWaiting(),
    queryFn: () => cafeKotApi.counterWaiting(),
    enabled,
    staleTime: 0,
    refetchInterval: 20_000,
  });
}

/** Served on a counter bill, or its undo; the list is read again after either. */
export function useCounterServedMutation(): UseMutationResult<
  void,
  unknown,
  { purchaseId: string; undo?: boolean }
> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, undo }) =>
      undo ? cafeKotApi.counterNotServed(purchaseId) : cafeKotApi.counterServed(purchaseId),
    onSettled: () => client.invalidateQueries({ queryKey: cafeKotKeys.counterWaiting() }),
  });
}

export { keyAfter, outcomeOf };
