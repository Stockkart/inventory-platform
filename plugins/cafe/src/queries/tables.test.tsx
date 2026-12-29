/** @vitest-environment jsdom */
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cafeTableKeys } from './keys';
import { useTableOrderAction } from './tableOrders';
import {
  useCreateCafeTableMutation,
  useSaveCafeQrSettingsMutation,
  useTableBoardQuery,
} from './tables';

const api = vi.hoisted(() => ({ board: vi.fn(), create: vi.fn(), saveSettings: vi.fn() }));

vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: api }));
// tables.ts shares the poll interval with tableOrders.ts, whose api needs localStorage.
vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: {} }));

function setup<T>(hook: () => T) {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, invalidate, ...renderHook(hook, { wrapper }) };
}

const boardKey = { queryKey: cafeTableKeys.board() };

describe('table board queries', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('reads the board under its own key', async () => {
    api.board.mockResolvedValue({ multipleCustomers: true, tables: [] });
    const { client, result } = setup(() => useTableBoardQuery());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(cafeTableKeys.board())).toEqual({
      multipleCustomers: true,
      tables: [],
    });
  });

  it('re-reads a board still fresh in the cache when the grid is opened again', async () => {
    api.board.mockResolvedValue({ multipleCustomers: true, tables: [] });
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
    client.setQueryData(cafeTableKeys.board(), { multipleCustomers: true, tables: [] });
    renderHook(() => useTableBoardQuery(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() => expect(api.board).toHaveBeenCalledTimes(1));
  });

  it.each([
    ['a table write', () => useCreateCafeTableMutation()],
    ['a settings save', () => useSaveCafeQrSettingsMutation()],
    ['a cashier action', () => useTableOrderAction(() => Promise.resolve())],
  ])('re-reads the board after %s', async (_, hook) => {
    const { invalidate, result } = setup(hook);
    await result.current.mutateAsync({} as never);
    expect(invalidate).toHaveBeenCalledWith(boardKey);
  });
});
