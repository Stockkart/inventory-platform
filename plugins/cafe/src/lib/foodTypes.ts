import type { FoodType } from '../types/menu';

/** The veg / non-veg choices for a dish and for an extra option. */
export const FOOD_TYPES = [
  { value: 'VEG', label: 'Veg' },
  { value: 'EGG', label: 'Egg' },
  { value: 'NON_VEG', label: 'Non-veg' },
  { value: 'NONE', label: 'Not set' },
] as const satisfies readonly { value: FoodType; label: string }[];
