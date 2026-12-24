import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productApi } from '@inventory-platform/product';
import { cafeRecipesApi } from '../api/cafe-recipes.api';
import { cafeRecipeKeys } from './keys';
import type { CafeRecipeSuggestionAction, SaveCafeRecipeInput } from '../types/recipes';

export function useCafeRecipesQuery(missing: boolean) {
  return useQuery({
    queryKey: cafeRecipeKeys.list(missing),
    queryFn: () => cafeRecipesApi.list(missing),
  });
}

/** Both filters' lists and the missing count change with any write; the server owns them. */
function useRecipeWrite<TVariables, TData>(write: (variables: TVariables) => Promise<TData>) {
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

export function useRecipeSuggestionsQuery() {
  return useQuery({
    queryKey: cafeRecipeKeys.suggestions(),
    queryFn: () => cafeRecipesApi.suggestions(),
  });
}

/** Changes a recipe, so the recipe list and the suggestions both reload. */
export function useAcceptRecipeSuggestionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: CafeRecipeSuggestionAction) => cafeRecipesApi.acceptSuggestion(action),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cafeRecipeKeys.all }),
    // A refusal means the card is out of date ("Reload the suggestions"), so reload it.
    onError: () => queryClient.invalidateQueries({ queryKey: cafeRecipeKeys.suggestions() }),
  });
}

/** Success or refusal, the list is reloaded: the line is hidden or out of date. */
export function useIgnoreRecipeSuggestionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: CafeRecipeSuggestionAction) => cafeRecipesApi.ignoreSuggestion(action),
    onSettled: () => queryClient.invalidateQueries({ queryKey: cafeRecipeKeys.suggestions() }),
  });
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
