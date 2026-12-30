import { useMemo, useRef, useState } from 'react';
import type { InventoryItem } from '@inventory-platform/product/types';
import type {
  MenuChoice,
  MenuItem,
  MenuRate,
  SellCatalog,
} from '@inventory-platform/product/types';
import type { FoodType } from '@inventory-platform/contracts';
import { FOOD_MARKS, FoodTypeMark, type MarkedFoodType } from './FoodTypeMark';
import { ExtrasDialog, dishExtraGroups, extrasSoldOut } from './ExtrasDialog';
import {
  Box,
  Button,
  CenteredLoader,
  EmptyState,
  Inline,
  Modal,
  Text,
  cn,
  productChrome,
} from '@inventory-platform/ui-kit';

function money(n: number): string {
  return `₹${n.toFixed(2)}`;
}

/**
 * A tile's price. Whole rupees drop the ".00" so a portion range stays on one line of a narrow
 * tile; a price with paise keeps both digits. The portion picker and the order still show the
 * full amount.
 */
function tileMoney(n: number): string {
  return Number.isInteger(n) ? `₹${n}` : money(n);
}

type CafeTab = {
  id: string;
  label: string;
  kind: 'all' | 'menu' | 'stock';
  /** How many tiles the tab shows, after the search filter. */
  count: number;
  tone?: string;
};

/** The words on a tile: name on top, price and an optional note underneath. */
function TileText({
  name,
  price,
  hint,
  foodType,
}: {
  name: string;
  price: string;
  hint?: string;
  foodType?: MenuItem['foodType'];
}) {
  return (
    <>
      <Text as="span" weight="semibold" className={productChrome.cafeCatalogTileName}>
        <FoodTypeMark foodType={foodType} /> {name}
      </Text>
      <Text as="span" className={productChrome.cafeCatalogTileMeta}>
        <Text as="span" weight="semibold" className={productChrome.cafeCatalogTilePrice}>
          {price}
        </Text>
        {hint ? (
          <Text as="span" className={productChrome.cafeCatalogTileHint}>
            {hint}
          </Text>
        ) : null}
      </Text>
    </>
  );
}

const SECTION_TONES = [
  productChrome.cafeTone0,
  productChrome.cafeTone1,
  productChrome.cafeTone2,
  productChrome.cafeTone3,
  productChrome.cafeTone4,
  productChrome.cafeTone5,
];

/**
 * A section's tone follows its position in the whole menu, not in the filtered view, so a search
 * or a tab switch never repaints Starter in Main Course's colour.
 */
export function sectionTone(position: number): string {
  return SECTION_TONES[position % SECTION_TONES.length];
}

/**
 * The portions a cashier may actually pick: a row with no frozen id or no name is a half-typed
 * menu row, and offering it would put a ref on the wire that resolves to nothing.
 */
export function sellablePortions(item: MenuItem): MenuRate[] {
  return (item.rates ?? []).filter((rate) => rate.id?.trim() && rate.name?.trim());
}

function portionPriceRange(portions: MenuRate[]): string {
  const prices = portions.map((rate) => Number(rate.price) || 0);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return low === high ? tileMoney(low) : `${tileMoney(low)} – ${tileMoney(high)}`;
}

const FOOD_TYPE_ORDER: MarkedFoodType[] = ['VEG', 'NON_VEG', 'EGG'];

/** Whether a dish passes the picked types; an unmarked dish passes only when nothing is picked. */
function matchesFood(foodType: FoodType | null | undefined, pickedKey: string): boolean {
  return !pickedKey || (!!foodType && pickedKey.split(',').includes(foodType));
}

export interface CafeSellCatalogPanelProps {
  catalog: SellCatalog | null;
  loading?: boolean;
  disabled?: boolean;
  filterQuery?: string;
  /**
   * Called with the portion the cashier chose, or with no portion for an unportioned item, and
   * with the extras picked for a dish that carries groups. A portioned item never reaches here
   * without a portion, nor a dish with groups without its dialog: the pickers are the only way in.
   */
  onAddMenuItem: (item: MenuItem, rate?: MenuRate, picks?: MenuChoice[]) => void;
  onAddDirectStock: (item: InventoryItem) => void;
}

function stockPrice(item: InventoryItem): number {
  return item.sellingPrice ?? item.priceToRetail ?? 0;
}

function stockAvailable(item: InventoryItem): number {
  return item.currentBaseCount ?? item.currentCount ?? 0;
}

export type LinkedStockBlock = 'missing' | 'outOfStock';

/**
 * What a menu placement of a stock lot can sell right now. The lot comes from `directStock`, which
 * holds only sell-direct lots: a lot deleted or no longer sell-direct is simply absent, and reads
 * as missing.
 */
export function linkedStockState(
  item: MenuItem,
  lotsById: Map<string, InventoryItem>,
): { lot: InventoryItem | null; blocked: LinkedStockBlock | null } {
  const lot = item.inventoryId ? lotsById.get(item.inventoryId) ?? null : null;
  if (!lot) return { lot: null, blocked: 'missing' };
  return { lot, blocked: stockAvailable(lot) <= 0 ? 'outOfStock' : null };
}

const BLOCKED_LABEL: Record<LinkedStockBlock, string> = {
  missing: 'Stock item missing',
  outOfStock: 'Out of stock',
};

export function CafeSellCatalogPanel({
  catalog,
  loading = false,
  disabled = false,
  filterQuery = '',
  onAddMenuItem,
  onAddDirectStock,
}: CafeSellCatalogPanelProps) {
  const sections = useMemo(() => catalog?.menu?.sections ?? [], [catalog]);
  const extraGroups = useMemo(() => catalog?.menu?.extraGroups ?? [], [catalog]);
  const directStock = useMemo(() => catalog?.directStock ?? [], [catalog]);
  const normalizedFilter = filterQuery.trim().toLowerCase();

  /** The food types picked above the menu; none picked shows everything. */
  const [foodFilter, setFoodFilter] = useState<MarkedFoodType[]>([]);
  /** Only the types this menu uses: a menu with no marks gets no filter. */
  const foodTypes = useMemo(() => {
    const used = new Set(sections.flatMap((s) => (s.items ?? []).map((item) => item.foodType)));
    return FOOD_TYPE_ORDER.filter((type) => used.has(type));
  }, [sections]);
  const picked = foodFilter.filter((type) => foodTypes.includes(type));
  const pickedKey = picked.join();

  const visibleSections = useMemo(
    () =>
      sections
        .map((section) => ({
          ...section,
          items: (section.items ?? []).filter((item) => {
            if (
              item.available === false ||
              !item.name?.trim() ||
              extrasSoldOut(item, extraGroups)
            ) {
              return false;
            }
            if (!matchesFood(item.foodType, pickedKey)) {
              return false;
            }
            if (!normalizedFilter) {
              return true;
            }
            return item.name.toLowerCase().includes(normalizedFilter);
          }),
        }))
        .filter((section) => section.items.length > 0),
    [sections, normalizedFilter, extraGroups, pickedKey],
  );

  const lotsById = useMemo(
    () => new Map(directStock.map((lot) => [lot.id, lot] as const)),
    [directStock],
  );

  /** Lots placed in a section. They sell from there, so Direct stock does not list them twice. */
  const linkedIds = useMemo(
    () =>
      new Set(
        sections.flatMap((section) =>
          (section.items ?? [])
            .filter((item) => item.sellMode === 'direct' && item.inventoryId)
            .map((item) => item.inventoryId as string),
        ),
      ),
    [sections],
  );

  const filteredDirectStock = useMemo(
    () =>
      directStock.filter((item) => {
        // Stock carries no veg / non-veg mark, so any food filter hides it.
        if (!item.name?.trim() || linkedIds.has(item.id) || pickedKey) {
          return false;
        }
        if (!normalizedFilter) {
          return true;
        }
        return item.name.toLowerCase().includes(normalizedFilter);
      }),
    [directStock, normalizedFilter, linkedIds, pickedKey],
  );

  const tonesBySectionId = useMemo(
    () => new Map(sections.map((section, position) => [section.id, sectionTone(position)])),
    [sections],
  );

  const tabs = useMemo((): CafeTab[] => {
    const menuCount = visibleSections.reduce((sum, section) => sum + section.items.length, 0);
    const next: CafeTab[] = [
      { id: 'all', label: 'All', kind: 'all', count: menuCount + filteredDirectStock.length },
    ];
    for (const section of visibleSections) {
      next.push({
        id: section.id,
        label: section.title || 'Menu',
        kind: 'menu',
        count: section.items.length,
        tone: tonesBySectionId.get(section.id),
      });
    }
    if (filteredDirectStock.length > 0) {
      next.push({
        id: '__stock__',
        label: 'Stock',
        kind: 'stock',
        count: filteredDirectStock.length,
        tone: productChrome.cafeToneStock,
      });
    }
    return next;
  }, [visibleSections, filteredDirectStock.length, tonesBySectionId]);

  const [activeTab, setActiveTab] = useState('all');
  const shellRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLElement>(null);

  /**
   * A new section starts from its first tile. On a wide screen the tiles scroll inside the panel.
   * On a narrow one the page scrolls and the section chips stay pinned; if they are pinned, the
   * panel's top has scrolled away and is brought back.
   */
  const selectTab = (id: string) => {
    setActiveTab(id);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    const shell = shellRef.current;
    const tabList = shell?.firstElementChild;
    if (!shell || !tabList) return;
    const pinned = tabList.getBoundingClientRect().top - shell.getBoundingClientRect().top > 1;
    if (pinned) shell.scrollIntoView?.({ block: 'start' });
  };
  /** The item whose portion picker is open. Null means no picker. */
  const [portionItem, setPortionItem] = useState<MenuItem | null>(null);
  const openPortions = portionItem ? sellablePortions(portionItem) : [];
  /** The dish (and portion) whose extras dialog is open. */
  const [extrasFor, setExtrasFor] = useState<{ item: MenuItem; rate?: MenuRate } | null>(null);

  /** A dish with groups goes through the extras dialog; any other is added as it stands. */
  const addOrAskExtras = (item: MenuItem, rate?: MenuRate) => {
    if (dishExtraGroups(item, extraGroups).length > 0) setExtrasFor({ item, rate });
    else onAddMenuItem(item, rate);
  };

  const resolvedTab = tabs.some((tab) => tab.id === activeTab) ? activeTab : 'all';

  const showStock = resolvedTab === 'all' || resolvedTab === '__stock__';

  const menuSectionsToRender =
    resolvedTab === 'all'
      ? visibleSections
      : visibleSections.filter((section) => section.id === resolvedTab);

  const hasMenu = visibleSections.length > 0;
  const hasDirectStock = filteredDirectStock.length > 0;

  if (loading) {
    return (
      <Box padding="lg" className={productChrome.cafeCatalogStatus}>
        <CenteredLoader label="Loading menu…" />
      </Box>
    );
  }

  const foodBar = foodTypes.length ? (
    <Inline
      role="group"
      aria-label="Filter by food type"
      gap="xs"
      flexWrap
      className={productChrome.cafeCatalogFoodBar}
    >
      {foodTypes.map((type) => {
        const on = picked.includes(type);
        return (
          <Button
            key={type}
            type="button"
            size="sm"
            variant={on ? 'solid' : 'outline'}
            aria-pressed={on}
            aria-label={FOOD_MARKS[type].label}
            onClick={() =>
              setFoodFilter(on ? picked.filter((other) => other !== type) : [...picked, type])
            }
          >
            <FoodTypeMark foodType={type} /> {FOOD_MARKS[type].label}
          </Button>
        );
      })}
    </Inline>
  ) : null;

  if (!hasMenu && !hasDirectStock) {
    return (
      <>
        {foodBar}
        <Box padding="lg" className={productChrome.cafeCatalogStatus}>
          <EmptyState
            title={
              normalizedFilter || pickedKey
                ? 'No items match your search'
                : 'No menu items yet. Add items in Menu admin.'
            }
          />
        </Box>
      </>
    );
  }

  return (
    <>
      {foodBar}
      <Box ref={shellRef} className={productChrome.cafeCatalogShell}>
        {tabs.length > 1 ? (
          <Box role="tablist" aria-label="Menu sections" className={productChrome.cafeCatalogTabs}>
            {tabs.map((tab) => {
              const isActive = resolvedTab === tab.id;
              return (
                <Button
                  key={tab.id}
                  type="button"
                  variant="ghost"
                  size="sm"
                  align="start"
                  role="tab"
                  aria-selected={isActive}
                  title={tab.label}
                  onClick={() => selectTab(tab.id)}
                  className={cn(
                    productChrome.cafeCatalogTab,
                    tab.tone && productChrome.cafeCatalogTabToned,
                    tab.tone,
                  )}
                >
                  <Text as="span" className={productChrome.cafeCatalogTabLabel}>
                    {tab.label}
                  </Text>
                  <Text as="span" className={productChrome.cafeCatalogTabCount}>
                    {tab.count}
                  </Text>
                </Button>
              );
            })}
          </Box>
        ) : null}

        <Box ref={scrollRef} className={productChrome.cafeCatalogScroll}>
          {menuSectionsToRender.map((section) => (
            <Box
              key={section.id}
              className={cn(productChrome.cafeCatalogSection, tonesBySectionId.get(section.id))}
            >
              <Inline align="center" gap="sm" className={productChrome.cafeCatalogSectionHeader}>
                <Text as="h3" className={productChrome.cafeCatalogSectionTitle}>
                  {section.title || 'Menu'}
                </Text>
                <Text as="span" className={productChrome.cafeCatalogCount}>
                  {section.items.length}
                </Text>
              </Inline>
              <Box className={productChrome.cafeCatalogGrid}>
                {section.items.map((item) => {
                  if (item.sellMode === 'direct') {
                    const { lot, blocked } = linkedStockState(item, lotsById);
                    return (
                      <Button
                        key={item.id}
                        type="button"
                        variant="outline"
                        disabled={disabled || blocked !== null}
                        onClick={() => {
                          if (lot) onAddDirectStock(lot);
                        }}
                        className={productChrome.cafeCatalogTileStock}
                      >
                        <TileText
                          name={lot?.name || item.name}
                          foodType={item.foodType}
                          price={lot ? tileMoney(stockPrice(lot)) : '—'}
                          hint={
                            blocked
                              ? BLOCKED_LABEL[blocked]
                              : `${stockAvailable(lot as InventoryItem)} in stock`
                          }
                        />
                      </Button>
                    );
                  }
                  const portions = sellablePortions(item);
                  const isPortioned = portions.length > 0;
                  const hasExtras = dishExtraGroups(item, extraGroups).length > 0;
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      variant="outline"
                      disabled={disabled}
                      onClick={() => (isPortioned ? setPortionItem(item) : addOrAskExtras(item))}
                      className={
                        isPortioned
                          ? productChrome.cafeCatalogTilePortioned
                          : productChrome.cafeCatalogTile
                      }
                    >
                      <TileText
                        name={item.name}
                        foodType={item.foodType}
                        price={
                          isPortioned
                            ? portionPriceRange(portions)
                            : tileMoney(item.sellingPrice ?? 0)
                        }
                        hint={
                          isPortioned
                            ? `${portions.length} portions`
                            : hasExtras
                            ? 'Choose extras'
                            : undefined
                        }
                      />
                    </Button>
                  );
                })}
              </Box>
            </Box>
          ))}

          {showStock && hasDirectStock ? (
            <Box className={cn(productChrome.cafeCatalogSection, productChrome.cafeToneStock)}>
              <Inline align="center" gap="sm" className={productChrome.cafeCatalogSectionHeader}>
                <Text as="h3" className={productChrome.cafeCatalogSectionTitle}>
                  Direct stock
                </Text>
                <Text as="span" className={productChrome.cafeCatalogCount}>
                  {filteredDirectStock.length}
                </Text>
              </Inline>
              <Box className={productChrome.cafeCatalogGrid}>
                {filteredDirectStock.map((item) => {
                  const available = stockAvailable(item);
                  const outOfStock = available <= 0;
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      variant="outline"
                      disabled={disabled || outOfStock}
                      onClick={() => onAddDirectStock(item)}
                      className={productChrome.cafeCatalogTileStock}
                    >
                      <TileText
                        name={item.name ?? ''}
                        price={tileMoney(stockPrice(item))}
                        hint={outOfStock ? 'Out of stock' : `${available} in stock`}
                      />
                    </Button>
                  );
                })}
              </Box>
            </Box>
          ) : null}
        </Box>

        {/*
        The picker is the only way a portioned item enters the cart. Each row carries its own
        price beside its own name: a cashier reading "Half" next to a range would have to guess
        which half of the range it is, and a guess at the counter becomes a wrong bill.
      */}
        <Modal open={portionItem !== null} onClose={() => setPortionItem(null)} size="sm">
          <Modal.Header
            title={portionItem ? `Choose portion — ${portionItem.name}` : 'Choose portion'}
          />
          <Modal.Body>
            <Box className={productChrome.cafeCatalogPortionList}>
              {openPortions.map((rate) => (
                <Button
                  key={rate.id}
                  type="button"
                  variant="outline"
                  disabled={disabled}
                  className={productChrome.cafeCatalogPortionRow}
                  onClick={() => {
                    if (!portionItem) return;
                    const item = portionItem;
                    setPortionItem(null);
                    addOrAskExtras(item, rate);
                  }}
                >
                  <Inline justify="between" align="center" width="full" gap="md">
                    <Text weight="semibold">{rate.name}</Text>
                    <Text weight="semibold" className={productChrome.cafeCatalogPortionPrice}>
                      {money(Number(rate.price) || 0)}
                    </Text>
                  </Inline>
                </Button>
              ))}
            </Box>
          </Modal.Body>
          <Modal.Footer>
            <Button type="button" variant="ghost" onClick={() => setPortionItem(null)}>
              Cancel
            </Button>
          </Modal.Footer>
        </Modal>
        {extrasFor ? (
          <ExtrasDialog
            dish={extrasFor.item}
            groups={dishExtraGroups(extrasFor.item, extraGroups)}
            portion={extrasFor.rate ?? null}
            onCancel={() => setExtrasFor(null)}
            onConfirm={(picks) => {
              const { item, rate } = extrasFor;
              setExtrasFor(null);
              onAddMenuItem(item, rate, picks);
            }}
          />
        ) : null}
      </Box>
    </>
  );
}
