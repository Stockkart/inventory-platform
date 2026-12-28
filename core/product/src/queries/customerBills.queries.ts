import { useInfiniteQuery } from '@tanstack/react-query';
import { purchasesApi } from '../api/purchases.api';
import { productKeys } from './keys';

export interface CustomerBillsParams {
  customerId: string;
  /** Inclusive sale dates, yyyy-MM-dd; leave out for all time. */
  from?: string;
  to?: string;
  /** Bills per page. */
  limit: number;
}

/**
 * One customer's completed bills, newest first, a page at a time. Read again each time it is
 * shown, so a bill just saved is in the list.
 */
export function useCustomerBillsQuery({ customerId, from, to, limit }: CustomerBillsParams) {
  return useInfiniteQuery({
    queryKey: productKeys.customerBills(customerId, from, to, limit),
    queryFn: ({ pageParam }) =>
      purchasesApi.search({ customerId, from, to, limit, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: Boolean(customerId),
    staleTime: 0,
  });
}
