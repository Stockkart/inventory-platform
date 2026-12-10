import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { purchaseSuggestionsApi } from '../api/purchaseSuggestions.api';
import { productKeys } from './keys';

/**
 * The Restock list for one period. The previous period's rows stay on screen while the new
 * ones load, so changing the period does not blank the page.
 */
export function usePurchaseSuggestionsQuery(coverDays: number) {
  return useQuery({
    queryKey: productKeys.purchaseSuggestions(coverDays),
    queryFn: () => purchaseSuggestionsApi.get(coverDays),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
