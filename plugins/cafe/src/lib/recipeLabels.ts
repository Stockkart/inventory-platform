import type { CafeRecipe } from '../types/recipes';

const SHORT_UNITS: Record<string, string> = { GMS: 'g', MLT: 'ml' };

/** How a base unit reads next to an amount: `GMS` → `g`, `MLT` → `ml`, others in lower case. */
export function unitLabel(baseUnit: string | null | undefined): string {
  const unit = (baseUnit ?? '').trim().toUpperCase();
  return SHORT_UNITS[unit] ?? unit.toLowerCase();
}

/** `Pizza · Large`, `Pizza`, or `Crust: Thin` for an extra option. */
export function recipeSlotLabel(
  recipe: Pick<CafeRecipe, 'kind' | 'dishName' | 'portionName' | 'groupName' | 'optionName'>,
): string {
  if (recipe.kind === 'EXTRA') return `${recipe.groupName ?? ''}: ${recipe.optionName ?? ''}`;
  return recipe.portionName ? `${recipe.dishName} · ${recipe.portionName}` : recipe.dishName ?? '';
}
