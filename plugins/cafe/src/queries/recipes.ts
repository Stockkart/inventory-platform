import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productApi } from '@inventory-platform/product';
import { cafeRecipesApi } from '../api/cafe-recipes.api';
import { cafeRecipeKeys } from './keys';
import type { SaveCafeRecipeInput } from '../types/recipes';

export function useCafeRecipesQuery(missing: boolean) {
  return useQuery({
    queryKey: cafeRecipeKeys.list(missing),
    queryFn: () => cafeRecipesApi.list(missing),
  });
}

/** Both filters' lists and the missing count change with any write; the server owns them. */
function useRecipeWrite<TVariables>(write: (variables: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cafeRecipeKeys.all }),
  });
}

export function useSaveCafeRecipeMutation() {
  return useRecipeWrite((input: SaveCafeRecipeInput) => cafeRecipesApi.save(input));
}

export function useDeleteCafeRecipeMutation() {
  return useRecipeWrite((target: string) => cafeRecipesApi.remove(target));
}

/** The shop's ingredients matching a typed name, for a recipe line (the registration search). */
export function useIngredientSuggestQuery(term: string) {
  const q = term.trim();
  return useQuery({
    queryKey: [...cafeRecipeKeys.all, 'ingredients', q] as const,
    queryFn: () => productApi.suggest(q),
    enabled: q.length >= 2,
  });
}
