import type { FoodType } from '@inventory-platform/contracts';
import { Box, cn, productChrome } from '@inventory-platform/ui-kit';

export type MarkedFoodType = Exclude<FoodType, 'NONE'>;

export const FOOD_MARKS = {
  VEG: { label: 'Veg', tone: productChrome.foodMarkVeg, triangle: false },
  EGG: { label: 'Egg', tone: productChrome.foodMarkEgg, triangle: false },
  NON_VEG: { label: 'Non-veg', tone: productChrome.foodMarkNonVeg, triangle: true },
} as const satisfies Record<MarkedFoodType, object>;

/**
 * The veg / non-veg mark beside a dish name: a square with a dot (veg green, egg amber) or a
 * triangle (non-veg red). Nothing at all for a dish the shop has not marked.
 */
export function FoodTypeMark({ foodType }: { foodType?: FoodType | null }) {
  if (!foodType || foodType === 'NONE') return null;
  const mark = FOOD_MARKS[foodType];
  return (
    <Box
      as="span"
      role="img"
      aria-label={mark.label}
      className={cn(productChrome.foodMark, mark.tone)}
    >
      <Box
        as="span"
        className={mark.triangle ? productChrome.foodMarkTriangle : productChrome.foodMarkDot}
      />
    </Box>
  );
}
