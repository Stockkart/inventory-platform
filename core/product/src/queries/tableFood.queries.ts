import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { tableFoodApi } from '../api/tableFood.api';
import { productKeys } from './keys';

/**
 * The party on an open table bill, read ahead because a paid bill is off the board. Call the result
 * as the payment starts: it answers from that read, still running or not. Null when unknown.
 */
export function useTableParty(purchaseId: string | null): () => Promise<string | null> {
  const queryClient = useQueryClient();
  const party = queryOptions({
    queryKey: productKeys.tableParty(purchaseId ?? ''),
    queryFn: () => tableFoodApi.partyOf(purchaseId ?? ''),
    staleTime: Infinity,
  });
  useQuery({ ...party, enabled: purchaseId !== null });
  return async () => (purchaseId === null ? null : queryClient.fetchQuery(party).catch(() => null));
}

/** What the party's kitchen orders are right now; never an earlier answer. */
export function useTableCooking(groupId: string) {
  return useQuery({
    queryKey: productKeys.tableCooking(groupId),
    queryFn: () => tableFoodApi.cooking(groupId),
    gcTime: 0,
  });
}
