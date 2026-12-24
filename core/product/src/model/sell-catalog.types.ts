import type { ShopMenu } from '@inventory-platform/contracts';
import type { InventoryItem } from './types.js';

export type {
  ExtraGroup,
  ExtraOption,
  MenuItem,
  MenuRate,
  MenuSection,
  ShopMenu,
  MenuSellMode,
} from '@inventory-platform/contracts';

/** Backend-assembled sell surface: menu sections + cafe direct stock. */
export interface SellCatalog {
  menu: ShopMenu;
  directStock: InventoryItem[];
}
