/** Encoded sellable identity: {@code kind:id} */

export const SELLABLE_KIND_INVENTORY = 'inventory';
export const SELLABLE_KIND_MENU = 'menu';

export function encodeSellableRef(kind: string, id: string): string {
  return `${kind}:${id}`;
}

/**
 * A menu item's sellable ref, optionally carrying the chosen portion: `menu:<itemId>@<rateId>`.
 *
 * The portion rides inside the ref rather than beside it so that the cart, which keys lines by
 * ref, gives Half and Full of one dish two separate lines without any further arrangement. Only
 * the frozen rate id travels — never the portion's display name, and never its price.
 */
export function menuSellableRef(menuItemId: string, rateId?: string | null): string {
  const rate = rateId?.trim();
  return encodeSellableRef(SELLABLE_KIND_MENU, rate ? `${menuItemId}@${rate}` : menuItemId);
}

export function inventorySellableRef(lotId: string): string {
  return encodeSellableRef(SELLABLE_KIND_INVENTORY, lotId);
}

export function parseSellableRef(
  encoded: string | null | undefined,
): { kind: string; id: string } | null {
  if (!encoded?.trim()) return null;
  const sep = encoded.indexOf(':');
  if (sep <= 0 || sep >= encoded.length - 1) return null;
  return {
    kind: encoded.slice(0, sep),
    id: encoded.slice(sep + 1),
  };
}

export function menuItemIdFromSellableRef(encoded: string | null | undefined): string | null {
  const parsed = parseSellableRef(encoded);
  if (parsed?.kind !== SELLABLE_KIND_MENU) return null;
  const at = parsed.id.indexOf('@');
  return at > 0 ? parsed.id.slice(0, at) : parsed.id;
}

/** The variant of a menu ref, the part after `@`: portion then `~group=option` choices. */
function menuVariant(encoded: string | null | undefined): string {
  const parsed = parseSellableRef(encoded);
  if (parsed?.kind !== SELLABLE_KIND_MENU) return '';
  const at = parsed.id.indexOf('@');
  return at > 0 ? parsed.id.slice(at + 1) : '';
}

/** The chosen portion's frozen id (up to the first `~`), or null for an unportioned menu ref. */
export function menuRateIdFromSellableRef(encoded: string | null | undefined): string | null {
  return menuVariant(encoded).split('~')[0] || null;
}

/** One extra picked on a dish: ids only, never a name or a price. */
export interface MenuChoice {
  groupId: string;
  optionId: string;
}

/** Plain code-unit order, the same as the API's `String.compareTo`; never `localeCompare`. */
function byCodeUnit(a: MenuChoice, b: MenuChoice): number {
  if (a.groupId !== b.groupId) return a.groupId < b.groupId ? -1 : 1;
  if (a.optionId !== b.optionId) return a.optionId < b.optionId ? -1 : 1;
  return 0;
}

/**
 * A dish's ref with its portion and extras: `menu:<itemId>@<portionId>~<groupId>=<optionId>…`,
 * or `menu:<itemId>@~<groupId>=<optionId>` with no portion. Picks are sorted by (group, option)
 * so one choice always gives one ref and the cart merges it into one line; the API
 * (`MenuChoices`) refuses any other order. Identity only: the price comes from the API.
 */
export function menuSellableRefWithChoices(
  itemId: string,
  portionId: string | null,
  picks: MenuChoice[],
): string {
  if (picks.length === 0) return menuSellableRef(itemId, portionId);
  const choices = [...picks]
    .sort(byCodeUnit)
    .map((pick) => `~${pick.groupId}=${pick.optionId}`)
    .join('');
  return encodeSellableRef(SELLABLE_KIND_MENU, `${itemId}@${portionId?.trim() ?? ''}${choices}`);
}

/** The extras a menu ref carries, in ref order; empty for a ref without any. */
export function choicesOfRef(encoded: string | null | undefined): MenuChoice[] {
  return menuVariant(encoded)
    .split('~')
    .slice(1)
    .map((pair) => {
      const [groupId, optionId] = pair.split('=');
      return { groupId, optionId };
    });
}

export function inventoryLotIdFromSellableRef(encoded: string | null | undefined): string | null {
  const parsed = parseSellableRef(encoded);
  return parsed?.kind === SELLABLE_KIND_INVENTORY ? parsed.id : null;
}

export function lineSellableRef(line: {
  sellableRef?: string | null;
  menuItemId?: string | null;
  inventoryId?: string | null;
  id?: string | null;
}): string | null {
  if (line.sellableRef?.trim()) return line.sellableRef.trim();
  if (line.menuItemId?.trim()) return menuSellableRef(line.menuItemId);
  const lot = line.inventoryId?.trim() ?? line.id?.trim();
  if (lot) return inventorySellableRef(lot);
  return null;
}
