export type MenuSellMode = 'menu' | 'direct';

/**
 * What a dish is, for the veg / non-veg mark. `NONE` is only ever sent, to clear a mark: the
 * server never stores it, so a saved menu has `VEG`, `EGG`, `NON_VEG` or nothing.
 */
export type FoodType = 'VEG' | 'EGG' | 'NON_VEG' | 'NONE';

/**
 * One sellable portion of a menu item — Qtr / Half / Full, each named and priced by the shop.
 *
 * `id` is a slug frozen when the portion is first named and never regenerated, because it is
 * what travels on the wire inside the sellable ref (`menu:<itemId>@<rateId>`). `name` is
 * display text the shop may rename freely; renaming must not orphan a cart line or a ticket,
 * which is why the name is never sent. The price is resolved server-side from the menu.
 */
export interface MenuRate {
  id: string;
  name: string;
  price: number;
}

/**
 * One choice inside an {@link ExtraGroup}: Thin crust, Extra cheese. Like {@link MenuRate}, `id`
 * is frozen once the server derives it and rides in the sellable ref; `name` is display text.
 */
export interface ExtraOption {
  /** Left out on a new option; the server derives it from the name on save. */
  id?: string;
  name: string;
  /** Added to the dish's unit price by the API. Zero or more. */
  price: number;
  foodType?: FoodType | null;
  /** Null reads as available. */
  available?: boolean | null;
}

/**
 * Choices defined once on the menu and attached to many dishes by id ("Choose your crust",
 * "Add toppings"). Required pick-one is `required: true, min 1, max 1`; optional up-to-N is
 * `required: false, min 0, max N`.
 */
export interface ExtraGroup {
  /** Left out on a new group; the server derives it from the name on save. */
  id?: string;
  name: string;
  required: boolean;
  min: number;
  max: number;
  options: ExtraOption[];
}

export interface MenuItem {
  id: string;
  name: string;
  /** Null when {@link MenuItem.rates} is non-empty: an item is priced one way or the other. */
  sellingPrice: number | null;
  sellMode: MenuSellMode;
  inventoryId?: string | null;
  available?: boolean;
  cgst?: string | null;
  sgst?: string | null;
  /** Kitchen station that makes this item. Blank means the default kitchen. */
  department?: string | null;
  /**
   * Named portions. When non-empty the item is portioned: `sellingPrice` is null and the only
   * way into a cart is by choosing one portion, whose id rides in the sellable ref.
   */
  rates?: MenuRate[];
  /** Veg / egg / non-veg mark. A save that leaves it out keeps the stored mark; `NONE` clears it. */
  foodType?: FoodType | null;
  spicy?: boolean | null;
  /** Up to 300 characters. Send `""` to clear. */
  description?: string | null;
  /** Key from the photo upload. Send `""` to clear. */
  photoKey?: string | null;
  /**
   * Ids of the {@link ExtraGroup}s picked from for this dish, in display order. A save that
   * leaves it out keeps the stored list; an empty list clears it.
   */
  extraGroupIds?: string[] | null;
}

export interface MenuSection {
  id: string;
  title: string;
  sortOrder?: number;
  items: MenuItem[];
}

export interface ShopMenu {
  id?: string;
  shopId?: string;
  verticalId?: string;
  pluginVersion?: string;
  revision?: number;
  sections: MenuSection[];
  /**
   * Whether the prices on this menu already contain GST. The server reads a menu that never
   * chose as true; a save that leaves it out keeps the stored choice.
   */
  menuPricesIncludeGst?: boolean;
  /** Shared extras dishes point at. A save that leaves it out keeps the stored groups. */
  extraGroups?: ExtraGroup[] | null;
  updatedAt?: string;
  updatedBy?: string;
}
