import { ChevronRight } from 'lucide-react';
import {
  Badge,
  Box,
  Button,
  Icon,
  Switch,
  Text,
  cn,
  productChrome,
} from '@inventory-platform/ui-kit';
import { CAFE_MENU_MARKS } from '../lib/pageGuides';
import type { MenuItem } from '../types/menu';
import { useMenuPhotoThumbnail } from './useMenuPhotoThumbnail';

/** One price on the row: "Half ₹150", or just "₹160" for a dish without portions. */
export interface RowPrice {
  label: string;
  amount: string;
}

const TILE_TONES = [
  productChrome.menuThumbToneA,
  productChrome.menuThumbToneB,
  productChrome.menuThumbToneC,
  productChrome.menuThumbToneD,
  productChrome.menuThumbToneE,
] as const;

/** "Paneer Butter Masala" → "PB"; "Lassi" → "LA". */
export function dishInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '·';
  const letters = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2);
  return letters.toLocaleUpperCase();
}

/** The soft colour class of a dish without a photo; the same name always gets the same one. */
export function toneTile(name: string): string {
  return TILE_TONES[toneFor(name || 'New')];
}

/** The same dish always gets the same soft colour. */
export function toneFor(name: string): number {
  let h = 0;
  for (const ch of name.trim().toLocaleLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % TILE_TONES.length;
}

export interface MenuDishRowProps {
  item: MenuItem;
  prices: RowPrice[];
  /** "Stock item", "BAR", "No ticket": shown small after the description. */
  note?: string;
  pending: boolean;
  disabled: boolean;
  onOpen: () => void;
  onSale: (available: boolean) => void;
  /** The first dish of the first section carries the tour's marks. */
  guideFirst?: boolean;
  /** A cashier's row: everything on show, only the On sale switch works. */
  readOnly?: boolean;
}

/**
 * A dish as a menu card shows it (cafe menu-tables M4): photo or initials, veg mark, name and
 * description, prices on the right, and the On sale switch. The row opens the dish's panel.
 */
export function MenuDishRow({
  item,
  prices,
  note,
  pending,
  disabled,
  onOpen,
  onSale,
  guideFirst = false,
  readOnly = false,
}: MenuDishRowProps) {
  const onSaleNow = item.available !== false;
  const name = item.name.trim() || 'Stock item';
  const photo = useMenuPhotoThumbnail(item.photoKey);
  const food = item.foodType && item.foodType !== 'NONE' ? item.foodType : null;
  const description = item.description?.trim();
  const body = (
    <>
      <Box
        as="span"
        aria-hidden
        className={cn(productChrome.menuThumb, !photo.url && TILE_TONES[toneFor(name)])}
      >
        {photo.url ? (
          <img src={photo.url} alt="" className={productChrome.menuThumbImg} />
        ) : (
          dishInitials(name)
        )}
      </Box>
      <Box as="span" className={productChrome.menuDishText}>
        <Box as="span" className={productChrome.menuDishTitle}>
          {food ? (
            <Box
              as="span"
              aria-hidden
              className={cn(
                productChrome.menuFoodDot,
                food === 'VEG' && productChrome.menuFoodVeg,
                food === 'EGG' && productChrome.menuFoodEgg,
                food === 'NON_VEG' && productChrome.menuFoodNonVeg,
              )}
            />
          ) : null}
          <Text as="span" className={productChrome.menuDishName}>
            {name}
            {item.spicy ? ' 🌶' : ''}
          </Text>
          {!onSaleNow ? <Badge variant="neutral">Sold out</Badge> : null}
        </Box>
        {description || note ? (
          <Text
            as="span"
            variant="caption"
            color="secondary"
            className={productChrome.menuDishMeta}
          >
            {[description, note].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </Box>
      <Box as="span" className={productChrome.menuDishPrices}>
        {prices.map((p) => (
          <Box as="span" key={p.label || 'price'} className={productChrome.menuDishPrice}>
            {p.label ? (
              <Text as="span" variant="caption" color="secondary">
                {p.label}
              </Text>
            ) : null}
            <Text as="span" weight="semibold" className={productChrome.menuDishAmount}>
              {p.amount}
            </Text>
          </Box>
        ))}
      </Box>
    </>
  );
  return (
    <Box
      as="li"
      className={cn(
        productChrome.menuDishRow,
        !onSaleNow && productChrome.menuDishRowOff,
        readOnly && productChrome.menuDishRowReadOnly,
      )}
      data-guide={guideFirst ? CAFE_MENU_MARKS.item : undefined}
    >
      {readOnly ? (
        <Box className={productChrome.menuDishOpen}>{body}</Box>
      ) : (
        <Button
          type="button"
          variant="ghost"
          className={productChrome.menuDishOpen}
          aria-label={`Edit ${name}`}
          disabled={disabled}
          onClick={onOpen}
          data-guide={guideFirst ? CAFE_MENU_MARKS.save : undefined}
        >
          {body}
          <Icon icon={ChevronRight} size="sm" aria-hidden />
        </Button>
      )}
      <Box
        className={productChrome.menuDishSale}
        data-guide={guideFirst ? CAFE_MENU_MARKS.available : undefined}
        title={onSaleNow ? 'On sale' : 'Sold out'}
      >
        <Switch
          id={`on-sale-${item.id}`}
          label=""
          aria-label={`${name} on sale`}
          checked={onSaleNow}
          disabled={pending || disabled}
          onChange={(e) => onSale(e.target.checked)}
        />
      </Box>
    </Box>
  );
}
