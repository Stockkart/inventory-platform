/** `PORTION` (a dish or one of its portions) or `EXTRA` (an option of an extra group). */
export type CafeRecipeKind = 'PORTION' | 'EXTRA';

/** `NO_INGREDIENTS` counts as having a recipe: it never shows as missing. */
export type CafeRecipeStatus = 'MISSING' | 'NO_INGREDIENTS' | 'SET';

export interface CafeRecipeLine {
  productId: string;
  name: string;
  /** The ingredient's base unit (g, ml or pcs); the quantity is a whole number of it. */
  baseUnit: string;
  quantity: number;
}

/** One recipe slot: a dish portion or an extra option, and its recipe if any. */
export interface CafeRecipe {
  /** `menu:<item>[@<portion>]` or `extra:<group>=<option>`. */
  target: string;
  kind: CafeRecipeKind;
  dishName?: string | null;
  portionName?: string | null;
  groupName?: string | null;
  optionName?: string | null;
  status: CafeRecipeStatus;
  noIngredients: boolean;
  lines: CafeRecipeLine[];
}

export interface CafeRecipeList {
  entries: CafeRecipe[];
  /** Slots with no recipe, whatever the filter. */
  missingCount: number;
}

/** Replaces the target's recipe. `lines` is empty when `noIngredients` is set. */
export interface SaveCafeRecipeInput {
  target: string;
  noIngredients: boolean;
  lines: { productId: string; quantity: number }[];
}

/** One recipe that uses the suggested ingredient: its amount now and the API's suggested amount. */
export interface CafeRecipeSuggestionLine {
  target: string;
  kind: CafeRecipeKind;
  dishName?: string | null;
  portionName?: string | null;
  groupName?: string | null;
  optionName?: string | null;
  current: number;
  suggested: number;
}

/** One ingredient whose real use between its two latest counts is more than 15% off its recipes. */
export interface CafeRecipeSuggestion {
  productId: string;
  name: string;
  baseUnit: string;
  openingCountId: string;
  /** Accept and ignore name this count. */
  closingCountId: string;
  from: string;
  to: string;
  realUse: number;
  /** What the recipes asked for over the same time. */
  expected: number;
  ratio: number;
  plates: number;
  recipeCount: number;
  /** "Potato is used in 3 recipes; the gap may come from any of them"; null for one recipe. */
  note?: string | null;
  lines: CafeRecipeSuggestionLine[];
}

export interface CafeRecipeSuggestionList {
  suggestions: CafeRecipeSuggestion[];
}

/** Accept or ignore one recipe line: the closing count, the recipe and the ingredient. */
export interface CafeRecipeSuggestionAction {
  countId: string;
  target: string;
  productId: string;
}
