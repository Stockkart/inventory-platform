import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import { CAFE_RECIPE_ENDPOINTS } from './endpoints';
import type {
  CafeRecipe,
  CafeRecipeList,
  CafeRecipeSuggestionAction,
  CafeRecipeSuggestionList,
  SaveCafeRecipeInput,
} from '../types/recipes';

export const cafeRecipesApi = {
  /** Every dish portion and extra option in menu order; `missing` keeps only those without a recipe. */
  list: async (missing: boolean): Promise<CafeRecipeList> =>
    (
      await apiClient.get<ApiResponse<CafeRecipeList>>(
        CAFE_RECIPE_ENDPOINTS.RECIPES,
        missing ? { missing: 'true' } : undefined,
      )
    ).data,

  save: async (input: SaveCafeRecipeInput): Promise<CafeRecipe> =>
    (await apiClient.put<ApiResponse<CafeRecipe>>(CAFE_RECIPE_ENDPOINTS.RECIPES, input)).data,

  remove: async (target: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(
      `${CAFE_RECIPE_ENDPOINTS.RECIPES}?target=${encodeURIComponent(target)}`,
    );
  },

  /** Heavy on the server (90 days of counts and sales), like Restock. */
  suggestions: async (): Promise<CafeRecipeSuggestionList> =>
    (await apiClient.get<ApiResponse<CafeRecipeSuggestionList>>(CAFE_RECIPE_ENDPOINTS.SUGGESTIONS))
      .data,

  /** Writes that one recipe line's suggested amount; returns the saved recipe. */
  acceptSuggestion: async (action: CafeRecipeSuggestionAction): Promise<CafeRecipe> =>
    (await apiClient.post<ApiResponse<CafeRecipe>>(CAFE_RECIPE_ENDPOINTS.SUGGESTION_ACCEPT, action))
      .data,

  /** Hides that recipe line until a newer count of the ingredient. */
  ignoreSuggestion: async (action: CafeRecipeSuggestionAction): Promise<void> => {
    await apiClient.post<ApiResponse<null>>(CAFE_RECIPE_ENDPOINTS.SUGGESTION_IGNORE, action);
  },
};
