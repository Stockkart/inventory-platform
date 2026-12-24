import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { shopMenuApi } from '@inventory-platform/product/api';
import type { InventoryItem } from '@inventory-platform/product/types';
import type {
  ExtraGroup,
  MenuItem,
  MenuRate,
  MenuSection,
  ShopMenu,
} from '@inventory-platform/plugin-cafe/types';
import { useAuthStore, useNotify, useShopAccessStore } from '@inventory-platform/session';
import {
  Alert,
  Badge,
  Box,
  Button,
  CenteredLoader,
  Checkbox,
  EmptyState,
  Icon,
  IconButton,
  Inline,
  Input,
  PageHeader,
  SearchInput,
  Stack,
  Switch,
  Text,
  cn,
  productChrome,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { StationSelect, stationsInMenu } from '../ui/StationSelect';
import { LinkedStockRow } from '../ui/LinkedStockRow';
import { StockItemPicker } from '../ui/StockItemPicker';
import { DishDetailsFields } from '../ui/DishDetailsFields';
import { ExtraGroupsEditor } from '../ui/ExtraGroupsEditor';
import { MenuAvailabilityList } from '../ui/MenuAvailabilityList';
import { DISH_PHOTO_UPLOAD_ENABLED } from '../lib/dishPhotos';
import { useSellDirectLotsQuery } from '../queries/sellDirectLots';
import { usePageGuide } from '@inventory-platform/routing';
import { CAFE_MENU_GUIDE_ID, CAFE_MENU_MARKS, cafeMenuGuideSteps } from '../lib/pageGuides';

export function meta() {
  return [{ title: 'Menu - StockKart' }, { name: 'description', content: 'Manage your cafe menu' }];
}

function newId(): string {
  return crypto.randomUUID();
}

function emptyItem(): MenuItem {
  return {
    id: newId(),
    name: '',
    sellingPrice: 0,
    sellMode: 'menu',
    available: true,
  };
}

function emptySection(): MenuSection {
  return {
    id: newId(),
    title: 'New section',
    sortOrder: 0,
    items: [emptyItem()],
  };
}

/**
 * A portion's id is a slug frozen the moment the portion is first named, and never regenerated.
 * It is what rides in the sellable ref (`menu:<itemId>@<rateId>`), so a later rename — "Half" to
 * "Half plate" — must leave it alone or every cart line and kitchen ticket pointing at it is
 * orphaned.
 */
function slugifyPortion(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function freezePortionId(name: string, siblings: MenuRate[]): string {
  const base = slugifyPortion(name) || 'portion';
  let candidate = base;
  let suffix = 2;
  while (siblings.some((r) => r.id === candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/** The portions that are real enough to save and to offer on Sell. */
function namedPortions(item: Pick<MenuItem, 'rates'>): MenuRate[] {
  return (item.rates ?? []).filter((r) => r.name.trim());
}

function normalizeSectionsForCompare(sections: MenuSection[]): string {
  return JSON.stringify(
    sections.map((s, idx) => ({
      title: s.title.trim() || 'Untitled',
      sortOrder: idx,
      items: s.items
        .filter((i) => i.name.trim())
        .map((i) => ({
          id: i.id,
          name: i.name.trim(),
          sellingPrice: i.sellMode === 'direct' ? null : Number(i.sellingPrice) || 0,
          // A placed stock lot differs from a dish only by these two; leave them out and adding or
          // removing a placement leaves Save greyed out.
          sellMode: i.sellMode === 'direct' ? ('direct' as const) : ('menu' as const),
          inventoryId: i.sellMode === 'direct' ? i.inventoryId ?? null : null,
          available: i.available !== false,
          // Must be compared too: without it, editing only the station leaves the menu looking
          // unchanged and Save stays disabled.
          department: (i.department ?? '').trim().toUpperCase(),
          // The four dish details: leave one out and a cashier who only changes it finds Save
          // greyed out. "Not set" and never set are the same thing: the server never stores NONE.
          foodType: i.foodType && i.foodType !== 'NONE' ? i.foodType : '',
          spicy: i.spicy === true,
          description: (i.description ?? '').trim(),
          photoKey: i.photoKey ?? '',
          // Same trap, same cost: leave the portions out and a cashier who renames Half or
          // reprices Full finds Save greyed out with their edit sitting on screen.
          rates: namedPortions(i).map((r) => ({
            id: r.id,
            name: r.name.trim(),
            price: Number(r.price) || 0,
          })),
          // Ticking a group on a dish is an edit like any other.
          extraGroupIds: i.sellMode === 'direct' ? [] : i.extraGroupIds ?? [],
        })),
    })),
  );
}

/**
 * The groups as they would be saved: names trimmed, unnamed groups and options dropped. Ids are
 * kept exactly as loaded (a new one has none until the server derives it).
 */
function cleanExtraGroups(groups: ExtraGroup[]): ExtraGroup[] {
  return groups
    .filter((g) => g.name.trim())
    .map((g) => ({
      ...g,
      name: g.name.trim(),
      options: g.options
        .filter((o) => o.name.trim())
        .map((o) => ({ ...o, name: o.name.trim(), price: Number(o.price) || 0 })),
    }));
}

/** Null (the server sent none and nothing was added) compares like an empty list. */
function normalizeGroupsForCompare(groups: ExtraGroup[] | null): string {
  return JSON.stringify(
    cleanExtraGroups(groups ?? []).map((g) => ({
      id: g.id ?? '',
      name: g.name,
      required: g.required,
      min: g.min,
      max: g.max,
      options: g.options.map((o) => ({
        id: o.id ?? '',
        name: o.name,
        price: o.price,
        foodType: o.foodType ?? 'NONE',
        available: o.available !== false,
      })),
    })),
  );
}

function menuItemMatchesSearch(item: MenuItem, sectionTitle: string, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  if (!item.name.trim()) return false;
  return (
    item.name.toLowerCase().includes(normalized) || sectionTitle.toLowerCase().includes(normalized)
  );
}

export function MenuAdminPage() {
  const { success: notifySuccess, error: notifyError } = useNotify;
  const { user } = useAuthStore();
  // Photos still being uploaded: Save waits, or the menu would be saved without them.
  const [uploads, setUploads] = useState(0);
  const trackUpload = useCallback(
    (uploading: boolean) => setUploads((n) => Math.max(0, n + (uploading ? 1 : -1))),
    [],
  );
  // Same rule as approving a stock correction: owner, admin or manager. Decides who may add photos.
  const access = useShopAccessStore((s) => (user?.shopId ? s.byShopId[user.shopId] : undefined));
  const accessError = useShopAccessStore((s) => s.error);
  const fetchAccess = useShopAccessStore((s) => s.fetchAccess);
  // Until the permissions arrive nobody is told they cannot edit: absent is not "not a manager".
  const canApprove = access?.stockCorrection?.canApprove ?? false;
  useEffect(() => {
    if (!access && !accessError) void fetchAccess();
  }, [access, accessError, fetchAccess]);
  const canUploadPhoto = DISH_PHOTO_UPLOAD_ENABLED && canApprove;
  const [menu, setMenu] = useState<ShopMenu | null>(null);
  const [sections, setSections] = useState<MenuSection[]>([]);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const savedSnapshotRef = useRef('');
  // Whether the menu's prices already contain GST. A menu that never chose is billed that way.
  const [pricesIncludeGst, setPricesIncludeGst] = useState(true);
  const savedPricesIncludeGstRef = useRef(true);
  // Shared extras. Null while the server has sent none and nothing was added, so a save leaves
  // them out and the stored groups are kept.
  const [extraGroups, setExtraGroups] = useState<ExtraGroup[] | null>(null);
  const savedExtraGroupsRef = useRef(normalizeGroupsForCompare(null));
  /** Groups a dish can be ticked with: only saved ones have the id a dish points at. */
  const attachableGroups = useMemo(() => (extraGroups ?? []).filter((g) => g.id), [extraGroups]);
  const knownStations = useMemo(() => stationsInMenu(sections), [sections]);
  const lotsQuery = useSellDirectLotsQuery();
  const lots = useMemo(() => lotsQuery.data ?? [], [lotsQuery.data]);
  const lotsError = lotsQuery.isError
    ? lotsQuery.error instanceof Error
      ? lotsQuery.error.message
      : 'Failed to load stock items'
    : null;
  /** Section whose "Add stock item" picker is open. */
  const [pickerSectionId, setPickerSectionId] = useState<string | null>(null);
  const lotsById = useMemo(() => new Map(lots.map((lot) => [lot.id, lot] as const)), [lots]);
  const linkedIds = useMemo(
    () =>
      new Set(
        sections.flatMap((s) =>
          s.items
            .filter((i) => i.sellMode === 'direct' && i.inventoryId)
            .map((i) => i.inventoryId as string),
        ),
      ),
    [sections],
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const hasActiveSearch = normalizedSearch.length > 0;

  const loadMenu = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await shopMenuApi.get();
      setMenu(data);
      const nextSections = data.sections?.length
        ? data.sections.map((s) => ({
            ...s,
            items: s.items?.length ? s.items : [emptyItem()],
          }))
        : [emptySection()];
      setSections(nextSections);
      savedSnapshotRef.current = normalizeSectionsForCompare(nextSections);
      const includeGst = data.menuPricesIncludeGst !== false;
      setPricesIncludeGst(includeGst);
      savedPricesIncludeGstRef.current = includeGst;
      setExtraGroups(data.extraGroups ?? null);
      savedExtraGroupsRef.current = normalizeGroupsForCompare(data.extraGroups ?? null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load menu';
      setError(message);
      notifyError(message);
    } finally {
      setIsLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    if (!loadedRef.current) {
      loadedRef.current = true;
      void loadMenu();
    }
  }, [loadMenu]);

  const isDirty = useMemo(
    () =>
      normalizeSectionsForCompare(sections) !== savedSnapshotRef.current ||
      pricesIncludeGst !== savedPricesIncludeGstRef.current ||
      normalizeGroupsForCompare(extraGroups) !== savedExtraGroupsRef.current,
    [sections, pricesIncludeGst, extraGroups],
  );

  const { totalItems, availableItems } = useMemo(() => {
    let total = 0;
    let available = 0;
    for (const section of sections) {
      for (const item of section.items) {
        if (!item.name.trim()) continue;
        total += 1;
        if (item.available !== false) available += 1;
      }
    }
    return { totalItems: total, availableItems: available };
  }, [sections]);

  const displaySections = useMemo(() => {
    if (!hasActiveSearch) return sections;
    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) =>
          menuItemMatchesSearch(item, section.title, searchQuery),
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [sections, hasActiveSearch, searchQuery]);

  const searchResultCount = useMemo(() => {
    if (!hasActiveSearch) return 0;
    return displaySections.reduce(
      (sum, section) => sum + section.items.filter((item) => item.name.trim()).length,
      0,
    );
  }, [displaySections, hasActiveSearch]);

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  const updateSection = (sectionId: string, patch: Partial<MenuSection>) => {
    setSections((prev) => prev.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)));
  };

  const updateItem = (sectionId: string, itemId: string, patch: Partial<MenuItem>) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id !== sectionId
          ? s
          : {
              ...s,
              items: s.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
            },
      ),
    );
  };

  const addStockItem = (sectionId: string, lot: InventoryItem) => {
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== sectionId) return s;
        // An untouched blank row is dropped rather than left beside the placement.
        const kept = s.items.filter((i) => i.name.trim() || i.sellMode === 'direct');
        return {
          ...s,
          items: [
            ...kept,
            {
              id: newId(),
              name: lot.name ?? 'Stock item',
              sellingPrice: null,
              sellMode: 'direct' as const,
              inventoryId: lot.id,
              available: true,
              department: '',
            },
          ],
        };
      }),
    );
    setPickerSectionId(null);
  };

  const addItem = (sectionId: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, items: [...s.items, emptyItem()] } : s)),
    );
  };

  const removeItem = (sectionId: string, itemId: string) => {
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== sectionId) return s;
        const next = s.items.filter((i) => i.id !== itemId);
        return { ...s, items: next.length ? next : [emptyItem()] };
      }),
    );
  };

  const updatePortions = (
    sectionId: string,
    itemId: string,
    change: (rates: MenuRate[]) => MenuRate[],
  ) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id !== sectionId
          ? s
          : {
              ...s,
              items: s.items.map((item) =>
                item.id === itemId ? { ...item, rates: change(item.rates ?? []) } : item,
              ),
            },
      ),
    );
  };

  const addPortion = (sectionId: string, itemId: string) => {
    updatePortions(sectionId, itemId, (rates) => [...rates, { id: '', name: '', price: 0 }]);
  };

  const removePortion = (sectionId: string, itemId: string, index: number) => {
    updatePortions(sectionId, itemId, (rates) => rates.filter((_, i) => i !== index));
  };

  const renamePortion = (sectionId: string, itemId: string, index: number, name: string) => {
    updatePortions(sectionId, itemId, (rates) =>
      rates.map((rate, i) => {
        if (i !== index) return rate;
        // Freeze the id on the first real name and never touch it again, so renaming later
        // changes only what the shop reads — not what the cart and the kitchen point at.
        const id =
          rate.id ||
          (name.trim()
            ? freezePortionId(
                name,
                rates.filter((_, j) => j !== index),
              )
            : '');
        return { ...rate, id, name };
      }),
    );
  };

  const repricePortion = (sectionId: string, itemId: string, index: number, price: string) => {
    updatePortions(sectionId, itemId, (rates) =>
      rates.map((rate, i) => (i === index ? { ...rate, price: Number(price) || 0 } : rate)),
    );
  };

  const removeSection = (sectionId: string) => {
    setSections((prev) => {
      const next = prev.filter((s) => s.id !== sectionId);
      return next.length ? next : [emptySection()];
    });
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      next.delete(sectionId);
      return next;
    });
  };

  const toggleSectionCollapsed = (sectionId: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSavedMessage(null);
    try {
      const cleaned: MenuSection[] = sections
        .map((s, idx) => ({
          ...s,
          sortOrder: idx,
          title: s.title.trim() || 'Untitled',
          items: s.items
            .filter((i) => i.name.trim())
            .map((i) => {
              if (i.sellMode === 'direct') {
                // The lot owns price and tax; the server clears them anyway.
                return {
                  ...i,
                  name: i.name.trim(),
                  sellingPrice: null,
                  rates: [],
                  sellMode: 'direct' as const,
                  inventoryId: i.inventoryId ?? null,
                };
              }
              const rates = namedPortions(i).map((r) => ({
                id: r.id || freezePortionId(r.name, []),
                name: r.name.trim(),
                price: Number(r.price) || 0,
              }));
              return {
                ...i,
                name: i.name.trim(),
                // One or the other, never both: a portioned item's price lives in its portions.
                sellingPrice: rates.length ? null : Number(i.sellingPrice) || 0,
                rates,
                sellMode: 'menu' as const,
                inventoryId: null,
              };
            }),
        }))
        .filter((s) => s.items.length > 0);

      const payload: ShopMenu = {
        revision: menu?.revision ?? 0,
        sections: cleaned.length ? cleaned : [emptySection()],
        menuPricesIncludeGst: pricesIncludeGst,
        // Sent as loaded when untouched (each dish's extraGroupIds rides on the item above), so a
        // save never depends on the server keeping what it was not sent.
        ...(extraGroups ? { extraGroups: cleanExtraGroups(extraGroups) } : {}),
      };

      const saved = await shopMenuApi.put(payload);
      setMenu(saved);
      const savedSections = saved.sections ?? cleaned;
      setSections(savedSections);
      savedSnapshotRef.current = normalizeSectionsForCompare(savedSections);
      const savedIncludeGst = saved.menuPricesIncludeGst !== false;
      setPricesIncludeGst(savedIncludeGst);
      savedPricesIncludeGstRef.current = savedIncludeGst;
      const savedGroups = saved.extraGroups ?? payload.extraGroups ?? null;
      setExtraGroups(savedGroups);
      savedExtraGroupsRef.current = normalizeGroupsForCompare(savedGroups);
      setSavedMessage('Menu saved successfully.');
      notifySuccess('Menu saved');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save menu';
      setError(message);
      notifyError(message);
    } finally {
      setIsSaving(false);
    }
  };

  // Tour (spec guided-tour). The steps on a dish point at the first section's first dish (and
  // unfold that section first). It never starts by itself over unsaved edits or the stock picker.
  const firstSection = displaySections[0];
  const firstDishId = firstSection?.items.find((i) => i.sellMode !== 'direct')?.id;
  const firstSectionId = useRef<string | undefined>(undefined);
  useEffect(() => {
    firstSectionId.current = firstSection?.id;
  });
  usePageGuide(
    !canApprove
      ? null
      : {
          id: CAFE_MENU_GUIDE_ID,
          ready: !isLoading,
          steps: cafeMenuGuideSteps({
            openFirstSection: () => {
              const id = firstSectionId.current;
              if (!id) return;
              setCollapsedSections((prev) => {
                if (!prev.has(id)) return prev;
                const next = new Set(prev);
                next.delete(id);
                return next;
              });
            },
          }),
          canAutoStart: () => !isDirty && pickerSectionId === null,
        },
  );

  if (!access) {
    return (
      <Stack gap="md" className={productChrome.menuAdminShell}>
        {accessError ? (
          <>
            <Alert variant="warning">
              Could not check what you may change on this menu. {accessError}
            </Alert>
            <Button
              type="button"
              variant="outline"
              onClick={() => void fetchAccess({ force: true })}
            >
              Try again
            </Button>
          </>
        ) : (
          <CenteredLoader label="Loading menu…" />
        )}
      </Stack>
    );
  }

  if (isLoading) {
    return (
      <Stack gap="md" className={productChrome.menuAdminShell}>
        <CenteredLoader label="Loading menu…" />
      </Stack>
    );
  }

  if (!canApprove) {
    // A cashier cannot save the menu (the API refuses it); they can still mark a dish sold out.
    return (
      <Stack gap="md" className={productChrome.menuAdminShell}>
        <PageHeader description="Mark a dish sold out, or available again." />
        <MenuAvailabilityList
          sections={sections.filter((s) => s.items.some((i) => i.name.trim()))}
          onChanged={(itemId, available, revision) => {
            setSections((prev) =>
              prev.map((s) => ({
                ...s,
                items: s.items.map((i) => (i.id === itemId ? { ...i, available } : i)),
              })),
            );
            setMenu((prev) => (prev ? { ...prev, revision } : prev));
          }}
        />
      </Stack>
    );
  }

  return (
    <Stack gap="md" className={productChrome.menuAdminShell}>
      <PageHeader
        description="Organize sellable items into sections. Prices set here appear on Sell."
        actions={
          <Inline gap="sm" flexWrap data-guide={CAFE_MENU_MARKS.save}>
            {isDirty ? <Badge variant="warning">Unsaved changes</Badge> : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => setSections((prev) => [...prev, emptySection()])}
            >
              + Add section
            </Button>
            <Button
              type="button"
              variant="solid"
              disabled={isSaving || !isDirty || uploads > 0}
              onClick={() => void handleSave()}
              loading={isSaving}
            >
              {isSaving ? 'Saving…' : 'Save menu'}
            </Button>
          </Inline>
        }
      />

      <Box className={productChrome.menuAdminStats} data-guide={CAFE_MENU_MARKS.stats}>
        <Box as="span" className={productChrome.menuAdminStat}>
          <Box as="span" className={productChrome.menuAdminStatValue}>
            {sections.length}
          </Box>
          {sections.length === 1 ? 'section' : 'sections'}
        </Box>
        <Box as="span" className={productChrome.menuAdminStat}>
          <Box as="span" className={productChrome.menuAdminStatValue}>
            {totalItems}
          </Box>
          {totalItems === 1 ? 'item' : 'items'}
        </Box>
        <Box as="span" className={productChrome.menuAdminStat}>
          <Icon icon={Check} size="sm" />
          <Box as="span" className={productChrome.menuAdminStatValue}>
            {availableItems}
          </Box>
          available
        </Box>
      </Box>

      <Box className={productChrome.menuAdminItemMeta}>
        <Switch
          label="Menu prices include GST"
          checked={pricesIncludeGst}
          onChange={() => setPricesIncludeGst((prev) => !prev)}
        />
        <Text as="span" className={productChrome.menuAdminItemMetaLabel}>
          {pricesIncludeGst
            ? 'A price of ₹120 is what the customer pays; the GST inside it is shown on the bill.'
            : 'GST is added on top of the price: ₹120 plus GST. Bills already open keep how they were priced.'}
        </Text>
      </Box>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {savedMessage ? <Alert variant="success">{savedMessage}</Alert> : null}

      <ExtraGroupsEditor groups={extraGroups ?? []} onChange={setExtraGroups} />

      <Box className={surfaceChrome.searchFilterBar} data-guide={CAFE_MENU_MARKS.search}>
        <Box className={surfaceChrome.searchFilterGrow}>
          <SearchInput
            grow
            flush
            buttonVariant="solid"
            leadingIcon={<Icon icon={Search} size="sm" />}
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search menu items or sections…"
            showSearchButton={false}
          />
        </Box>
        {hasActiveSearch ? (
          <>
            <Box className={surfaceChrome.searchFilterDivider} aria-hidden />
            <Button type="button" variant="ghost" size="sm" onClick={handleClearSearch}>
              Clear
            </Button>
          </>
        ) : null}
      </Box>
      {hasActiveSearch ? (
        <Text variant="caption" color="secondary">
          {searchResultCount} {searchResultCount === 1 ? 'match' : 'matches'} for &ldquo;
          {searchQuery.trim()}&rdquo;
        </Text>
      ) : null}

      {sections.length === 0 ? (
        <EmptyState
          title="No menu sections yet"
          description="Create a section for mains, beverages, or combos."
          action={
            <Button type="button" variant="solid" onClick={() => setSections([emptySection()])}>
              Create first section
            </Button>
          }
        />
      ) : hasActiveSearch && displaySections.length === 0 ? (
        <EmptyState
          title="No menu items found"
          description="Try a different name or section, or clear the search."
          action={
            <Button type="button" variant="solid" onClick={handleClearSearch}>
              Clear search
            </Button>
          }
        />
      ) : (
        <Box className={productChrome.menuAdminSections} data-guide={CAFE_MENU_MARKS.sections}>
          {displaySections.map((section, si) => {
            const isCollapsed = !hasActiveSearch && collapsedSections.has(section.id);
            const namedItems = section.items.filter((i) => i.name.trim());
            const sectionTitle = section.title.trim() || 'section';
            return (
              <Box key={section.id} className={productChrome.menuAdminSection}>
                <Box
                  className={productChrome.menuAdminSectionHeader}
                  data-guide={si === 0 ? CAFE_MENU_MARKS.section : undefined}
                >
                  <IconButton
                    size="sm"
                    label={isCollapsed ? 'Expand section' : 'Collapse section'}
                    onClick={() => toggleSectionCollapsed(section.id)}
                  >
                    <Icon icon={isCollapsed ? ChevronRight : ChevronDown} size="sm" />
                  </IconButton>
                  <Input
                    value={section.title}
                    onChange={(e) => updateSection(section.id, { title: e.target.value })}
                    placeholder="Section title (e.g. Main course)"
                    className={productChrome.menuAdminSectionTitle}
                  />
                  <Badge variant="neutral">
                    {namedItems.length || section.items.length}{' '}
                    {(namedItems.length || section.items.length) === 1 ? 'item' : 'items'}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={productChrome.menuAdminDeleteSection}
                    onClick={() => removeSection(section.id)}
                  >
                    Delete
                  </Button>
                </Box>

                {!isCollapsed ? (
                  <Box className={productChrome.menuAdminSectionBody}>
                    <Box className={productChrome.menuAdminItemGrid}>
                      {section.items.map((item) => {
                        if (item.sellMode === 'direct') {
                          return (
                            <LinkedStockRow
                              key={item.id}
                              item={item}
                              lot={item.inventoryId ? lotsById.get(item.inventoryId) ?? null : null}
                              knownStations={knownStations}
                              onChange={(patch) => updateItem(section.id, item.id, patch)}
                              onRemove={() => removeItem(section.id, item.id)}
                              details={
                                <DishDetailsFields
                                  item={item}
                                  stockItem
                                  canUploadPhoto={false}
                                  onChange={(patch) => updateItem(section.id, item.id, patch)}
                                  onUploadingChange={trackUpload}
                                />
                              }
                            />
                          );
                        }
                        const isAvailable = item.available !== false;
                        const portions = item.rates ?? [];
                        const isPortioned = namedPortions(item).length > 0;
                        return (
                          <Box
                            key={item.id}
                            className={cn(
                              productChrome.menuAdminItem,
                              !isAvailable && productChrome.menuAdminItemUnavailable,
                            )}
                            data-guide={
                              si === 0 && item.id === firstDishId ? CAFE_MENU_MARKS.item : undefined
                            }
                          >
                            <Inline gap="sm" align="start" width="full">
                              <Input
                                value={item.name}
                                onChange={(e) =>
                                  updateItem(section.id, item.id, {
                                    name: e.target.value,
                                  })
                                }
                                placeholder="Item name"
                                className={productChrome.menuAdminItemName}
                              />
                              <IconButton
                                size="sm"
                                label="Remove item"
                                title="Remove item"
                                onClick={() => removeItem(section.id, item.id)}
                              >
                                ×
                              </IconButton>
                            </Inline>

                            {isPortioned ? null : (
                              <Box className={productChrome.menuAdminItemPriceRow}>
                                <Text as="span" className={productChrome.menuAdminItemPricePrefix}>
                                  ₹
                                </Text>
                                <Input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  value={item.sellingPrice || ''}
                                  onChange={(e) =>
                                    updateItem(section.id, item.id, {
                                      sellingPrice: Number(e.target.value),
                                    })
                                  }
                                  placeholder="0.00"
                                  className={productChrome.menuAdminItemPrice}
                                  aria-label="Price"
                                />
                              </Box>
                            )}

                            {/*
                              Portions are named and priced here exactly as custom rates are on
                              the pricing screen: a row of name + price, added and removed one at
                              a time. An item is priced one way or the other — once a portion is
                              named, the single price above steps aside.
                            */}
                            <Box className={productChrome.menuAdminPortionSection}>
                              <Box className={productChrome.menuAdminPortionHead}>
                                <Text as="span" className={productChrome.menuAdminItemPricePrefix}>
                                  Portions
                                </Text>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => addPortion(section.id, item.id)}
                                >
                                  Add portion
                                </Button>
                              </Box>
                              {portions.length === 0 ? (
                                <Text as="p" className={productChrome.menuAdminPortionHint}>
                                  None — this item sells at the single price above. Add Qtr, Half or
                                  Full to price it by portion instead.
                                </Text>
                              ) : (
                                <>
                                  {portions.map((rate, i) => (
                                    <Box
                                      // By position, not by `rate.id`: the id is frozen on the first
                                      // letter typed, and a key that changes mid-keystroke remounts
                                      // the row and drops focus after one character. The inputs are
                                      // fully controlled, so a positional key loses nothing.
                                      key={i}
                                      className={productChrome.menuAdminPortionRow}
                                    >
                                      <Input
                                        value={rate.name}
                                        onChange={(e) =>
                                          renamePortion(section.id, item.id, i, e.target.value)
                                        }
                                        placeholder="e.g. Half"
                                        aria-label={`Portion ${i + 1} name for ${
                                          item.name.trim() || 'new item'
                                        }`}
                                      />
                                      <Input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={rate.price || ''}
                                        onChange={(e) =>
                                          repricePortion(section.id, item.id, i, e.target.value)
                                        }
                                        placeholder="0.00"
                                        className={productChrome.menuAdminPortionPrice}
                                        aria-label={`Portion ${i + 1} price for ${
                                          item.name.trim() || 'new item'
                                        }`}
                                      />
                                      <IconButton
                                        size="sm"
                                        label={`Remove portion ${rate.name.trim() || i + 1}`}
                                        onClick={() => removePortion(section.id, item.id, i)}
                                      >
                                        ×
                                      </IconButton>
                                    </Box>
                                  ))}
                                </>
                              )}
                            </Box>

                            <DishDetailsFields
                              item={item}
                              stockItem={false}
                              canUploadPhoto={canUploadPhoto}
                              onChange={(patch) => updateItem(section.id, item.id, patch)}
                              onUploadingChange={trackUpload}
                            />

                            {attachableGroups.length > 0 ? (
                              <Box className={productChrome.menuAdminPortionSection}>
                                <Text as="span" className={productChrome.menuAdminItemPricePrefix}>
                                  Extras
                                </Text>
                                {attachableGroups.map((group) => {
                                  const groupId = group.id as string;
                                  const attached = item.extraGroupIds ?? [];
                                  const on = attached.includes(groupId);
                                  return (
                                    <Checkbox
                                      key={groupId}
                                      id={`extra-${item.id}-${groupId}`}
                                      label={group.name}
                                      aria-label={`${group.name} on ${
                                        item.name.trim() || 'this item'
                                      }`}
                                      checked={on}
                                      onChange={() =>
                                        updateItem(section.id, item.id, {
                                          extraGroupIds: on
                                            ? attached.filter((id) => id !== groupId)
                                            : [...attached, groupId],
                                        })
                                      }
                                    />
                                  );
                                })}
                              </Box>
                            ) : null}

                            <Box className={productChrome.menuAdminItemPriceRow}>
                              <Text as="span" className={productChrome.menuAdminItemPricePrefix}>
                                Station
                              </Text>
                              <StationSelect
                                value={item.department ?? ''}
                                knownStations={knownStations}
                                ariaLabel={`Station for ${item.name || 'this item'}`}
                                onChange={(next) =>
                                  updateItem(section.id, item.id, { department: next })
                                }
                              />
                            </Box>

                            <Box
                              className={productChrome.menuAdminItemMeta}
                              data-guide={
                                si === 0 && item.id === firstDishId
                                  ? CAFE_MENU_MARKS.available
                                  : undefined
                              }
                            >
                              <Text as="span" className={productChrome.menuAdminItemMetaLabel}>
                                {isAvailable ? 'Available' : 'Hidden'}
                              </Text>
                              <Switch
                                label={isAvailable ? 'Mark unavailable' : 'Mark available'}
                                checked={isAvailable}
                                onChange={() =>
                                  updateItem(section.id, item.id, {
                                    available: !isAvailable,
                                  })
                                }
                                aria-pressed={isAvailable}
                              />
                            </Box>

                            {/* Same save as the header: the menu is saved as one document, and a
                                 card-level button saves it from where the cashier is editing. */}
                            <Button
                              type="button"
                              variant="solid"
                              size="sm"
                              fullWidth
                              disabled={isSaving || !isDirty || uploads > 0}
                              onClick={() => void handleSave()}
                              loading={isSaving}
                            >
                              {isSaving ? 'Saving…' : 'Save'}
                            </Button>
                          </Box>
                        );
                      })}
                    </Box>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={productChrome.menuAdminAddItem}
                      onClick={() => addItem(section.id)}
                      data-guide={si === 0 ? CAFE_MENU_MARKS.add : undefined}
                    >
                      + Add item to {sectionTitle}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={productChrome.menuAdminAddItem}
                      onClick={() => setPickerSectionId(section.id)}
                    >
                      + Add stock item to {sectionTitle}
                    </Button>
                  </Box>
                ) : null}
              </Box>
            );
          })}
        </Box>
      )}
      <StockItemPicker
        open={pickerSectionId !== null}
        lots={lots}
        linkedIds={linkedIds}
        loadError={lotsError}
        onPick={(lot) => {
          if (pickerSectionId) addStockItem(pickerSectionId, lot);
        }}
        onClose={() => setPickerSectionId(null)}
      />
    </Stack>
  );
}
