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
