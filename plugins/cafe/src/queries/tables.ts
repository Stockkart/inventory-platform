import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cafeTablesApi } from '../api/cafe-tables.api';
import { cafeTableKeys } from './keys';
import { QUEUE_POLL_MS } from './tableOrders';
import type { CafeQrSettingsInput, CafeTableInput } from '../types/tables';

export function useCafeTablesQuery() {
  return useQuery({ queryKey: cafeTableKeys.list(), queryFn: () => cafeTablesApi.list() });
}

export function useCafeQrSettingsQuery() {
  return useQuery({
    queryKey: cafeTableKeys.settings(),
    queryFn: () => cafeTablesApi.getSettings(),
  });
}

export function useCafeShopQrQuery() {
  return useQuery({ queryKey: cafeTableKeys.shopQr(), queryFn: () => cafeTablesApi.shopQr() });
}

export function useTableBoardQuery() {
  return useQuery({
    queryKey: cafeTableKeys.board(),
    queryFn: () => cafeTablesApi.board(),
    refetchInterval: QUEUE_POLL_MS,
    // Sell and checkout do not invalidate the board; a stale "free" tile would open a second bill.
    refetchOnMount: 'always',
  });
}

/** Every table write refreshes the list and the board; the server owns the order and the tokens. */
function useTableWrite<TVariables>(write: (variables: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: cafeTableKeys.list() }),
        queryClient.invalidateQueries({ queryKey: cafeTableKeys.board() }),
        queryClient.invalidateQueries({ queryKey: cafeTableKeys.shopQr() }),
      ]),
  });
}

export function useCreateCafeTableMutation() {
  return useTableWrite((input: CafeTableInput) => cafeTablesApi.create(input));
}

export function useUpdateCafeTableMutation() {
  return useTableWrite((v: { tableId: string; input: CafeTableInput }) =>
    cafeTablesApi.update(v.tableId, v.input),
  );
}

export function useDeleteCafeTableMutation() {
  return useTableWrite((tableId: string) => cafeTablesApi.remove(tableId));
}

export function useRegenerateCafeQrMutation() {
  return useTableWrite((tableId: string) => cafeTablesApi.regenerateQr(tableId));
}

export function useRegenerateShopQrMutation() {
  return useTableWrite(() => cafeTablesApi.regenerateShopQr());
}

export function useSaveCafeQrSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CafeQrSettingsInput) => cafeTablesApi.saveSettings(input),
    onSuccess: (saved) => {
      queryClient.setQueryData(cafeTableKeys.settings(), saved);
      // The board carries the one-customer setting.
      return queryClient.invalidateQueries({ queryKey: cafeTableKeys.board() });
    },
  });
}
