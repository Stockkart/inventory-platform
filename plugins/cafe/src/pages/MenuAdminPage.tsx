import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Search, Settings, Trash2 } from 'lucide-react';
import { shopMenuApi } from '@inventory-platform/product/api';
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
  Box,
  Button,
  CenteredLoader,
  Checkbox,
  ConfirmDialog,
  DotsMenu,
  Drawer,
  EmptyState,
  FormField,
  Icon,
  IconButton,
  Inline,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Textarea,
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
import { MenuDishRow, type RowPrice } from '../ui/MenuDishRow';
import { DishPhotoTile, FoodTypeChips } from '../ui/DishPanelParts';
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
  const [menu, setMenu] = useState<ShopMenu | null>(null);
  const [sections, setSections] = useState<MenuSection[]>([]);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
  /**
   * The dish open in the edit panel (cafe menu-tables M1). Its fields edit the page's menu
   * directly; `before` is the menu as it was when the panel opened, put back on Discard.
   */
  const [editing, setEditing] = useState<{
    sectionId: string;
    itemId: string;
    isNew: boolean;
    before: MenuSection[];
  } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [deletingDish, setDeletingDish] = useState(false);
  /** A section dialog: rename, a station for all its dishes, delete; or a new section. */
  const [sectionDialog, setSectionDialog] = useState<
    | { kind: 'new' | 'rename'; sectionId: string | null; title: string }
    | { kind: 'station'; sectionId: string; station: string }
    | { kind: 'delete'; sectionId: string }
    | null
  >(null);
  /** Menu settings (prices include GST, shared extras), and what they were when it opened. */
  const [settingsOpen, setSettingsOpen] = useState<{
    pricesIncludeGst: boolean;
    extraGroups: ExtraGroup[] | null;
  } | null>(null);
  /** Dishes whose On sale switch is being saved. */
  const [availabilityPending, setAvailabilityPending] = useState<ReadonlySet<string>>(new Set());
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

  const toggleSectionCollapsed = (sectionId: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  /**
   * Saves the menu (one document). `next` saves a change that is not on screen yet (a section
   * renamed in its dialog, a stock item just picked), so the press and the save are one step.
   * Resolves true when the server kept it.
   */
  const handleSave = async (next?: {
    sections?: MenuSection[];
    pricesIncludeGst?: boolean;
    extraGroups?: ExtraGroup[] | null;
  }): Promise<boolean> => {
    const nextSections = next?.sections ?? sections;
    const nextIncludeGst = next?.pricesIncludeGst ?? pricesIncludeGst;
    const nextGroups = next && 'extraGroups' in next ? next.extraGroups ?? null : extraGroups;
    setIsSaving(true);
    setError(null);
    try {
      const cleaned: MenuSection[] = nextSections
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
        menuPricesIncludeGst: nextIncludeGst,
        // Sent as loaded when untouched (each dish's extraGroupIds rides on the item above), so a
        // save never depends on the server keeping what it was not sent.
        ...(nextGroups ? { extraGroups: cleanExtraGroups(nextGroups) } : {}),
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
      notifySuccess('Menu saved');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save menu';
      setError(message);
      notifyError(message);
      return false;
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

  const findItem = (sectionId: string, itemId: string) =>
    sections.find((x) => x.id === sectionId)?.items.find((i) => i.id === itemId) ?? null;

  /** Opens a dish in the edit panel; a new one is added to its section first. */
  const openDish = (sectionId: string, itemId: string | null) => {
    const before = sections;
    if (itemId) {
      setEditing({ sectionId, itemId, isNew: false, before });
      return;
    }
    const fresh = emptyItem();
    setSections((prev) =>
      prev.map((x) =>
        x.id === sectionId
          ? {
              ...x,
              items: [...x.items.filter((i) => i.name.trim() || i.sellMode === 'direct'), fresh],
            }
          : x,
      ),
    );
    setEditing({ sectionId, itemId: fresh.id, isNew: true, before });
  };

  const closeDish = (force = false) => {
    if (!editing) return;
    if (!force && isDirty) {
      setDiscarding(true);
      return;
    }
    setEditing(null);
  };

  const discardDish = () => {
    if (editing) setSections(editing.before);
    setDiscarding(false);
    setEditing(null);
  };

  const saveDish = async () => {
    if (await handleSave()) setEditing(null);
  };

  const deleteDish = async () => {
    if (!editing) return;
    const next = sections
      .map((x) =>
        x.id === editing.sectionId
          ? { ...x, items: x.items.filter((i) => i.id !== editing.itemId) }
          : x,
      )
      .filter((x) => x.items.some((i) => i.name.trim() || i.sellMode === 'direct'));
    if (editing.isNew) {
      setSections(editing.before);
      setEditing(null);
      return;
    }
    if (await handleSave({ sections: next })) setEditing(null);
  };

  /** On sale or sold out, saved at once like the cashier's list: no menu save needed. */
  const setOnSale = async (itemId: string, available: boolean) => {
    setAvailabilityPending((prev) => new Set(prev).add(itemId));
    try {
      const { revision } = await shopMenuApi.setAvailability([{ id: itemId, available }]);
      setSections((prev) => {
        const next = prev.map((x) => ({
          ...x,
          items: x.items.map((i) => (i.id === itemId ? { ...i, available } : i)),
        }));
        savedSnapshotRef.current = normalizeSectionsForCompare(next);
        return next;
      });
      setMenu((prev) => (prev ? { ...prev, revision } : prev));
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Could not change the dish');
    } finally {
      setAvailabilityPending((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  const submitSectionDialog = async () => {
    const d = sectionDialog;
    if (!d) return;
    if (d.kind === 'new') {
      const title = d.title.trim();
      if (!title) return;
      // A section is kept once it has a dish, so the new one opens with its first dish.
      const section = { ...emptySection(), title, items: [] as MenuItem[] };
      const before = sections;
      const fresh = emptyItem();
      setSections((prev) => [...prev, { ...section, items: [fresh] }]);
      setSectionDialog(null);
      setEditing({ sectionId: section.id, itemId: fresh.id, isNew: true, before });
      return;
    }
    let next = sections;
    if (d.kind === 'rename') {
      if (!d.title.trim()) return;
      next = sections.map((x) => (x.id === d.sectionId ? { ...x, title: d.title.trim() } : x));
    } else if (d.kind === 'station') {
      next = sections.map((x) =>
        x.id === d.sectionId
          ? { ...x, items: x.items.map((i) => ({ ...i, department: d.station })) }
          : x,
      );
    } else if (d.kind === 'delete') {
      next = sections.filter((x) => x.id !== d.sectionId);
    }
    if (await handleSave({ sections: next.length ? next : [emptySection()] }))
      setSectionDialog(null);
  };

  /** The row's prices: each portion, or the one price; a stock item shows its lot's price. */
  const rowPrices = (item: MenuItem): RowPrice[] => {
    const money = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
    if (item.sellMode === 'direct') {
      const lot = item.inventoryId ? lotsById.get(item.inventoryId) : null;
      return lot ? [{ label: '', amount: money(lot.sellingPrice ?? lot.priceToRetail ?? 0) }] : [];
    }
    const portions = namedPortions(item);
    if (portions.length)
      return portions.map((r) => ({ label: r.name.trim(), amount: money(r.price) }));
    return [{ label: '', amount: money(Number(item.sellingPrice) || 0) }];
  };

  /** Small words after the description: a stock item, a station other than the kitchen. */
  const rowNote = (item: MenuItem): string => {
    const parts: string[] = [];
    if (item.sellMode === 'direct') {
      parts.push(
        item.inventoryId && lotsById.get(item.inventoryId) ? 'Stock item' : 'Stock item missing',
      );
    }
    const station = (item.department ?? '').trim().toUpperCase();
    if (station && station !== 'KITCHEN') parts.push(station === 'NONE' ? 'No ticket' : station);
    return parts.join(' · ');
  };

  const editingSection = editing ? sections.find((x) => x.id === editing.sectionId) ?? null : null;
  const editingItem = editing ? findItem(editing.sectionId, editing.itemId) : null;
  const soldOut = totalItems - availableItems;

  /** The fields of one dish, in the edit panel. */
  const dishFields = (section: MenuSection, item: MenuItem) => {
    if (item.sellMode === 'direct') {
      return (
        <LinkedStockRow
          item={item}
          lot={item.inventoryId ? lotsById.get(item.inventoryId) ?? null : null}
          knownStations={knownStations}
          onChange={(patch) => updateItem(section.id, item.id, patch)}
          onRemove={() => void deleteDish()}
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
    const portions = item.rates ?? [];
    // By portion as soon as there is a row, named or not, so a new row is not snapped away.
    const byPortion = portions.length > 0;
    const label = item.name.trim() || 'new item';
    const description = item.description ?? '';
    return (
      <Box className={productChrome.menuDishFields}>
        <Box as="section" className={productChrome.dishGroup}>
          <Text as="h3" className={productChrome.dishGroupTitle}>
            Dish
          </Text>
          <FormField label="Dish name" htmlFor={`dish-name-${item.id}`} required>
            <Input
              id={`dish-name-${item.id}`}
              value={item.name}
              autoFocus={editing?.isNew}
              onChange={(e) => updateItem(section.id, item.id, { name: e.target.value })}
              placeholder="Paneer Tikka"
            />
          </FormField>
          <Box className={productChrome.dishTypeRow}>
            <FoodTypeChips
              name={item.name.trim() || 'this dish'}
              value={item.foodType ?? 'NONE'}
              onChange={(foodType) => updateItem(section.id, item.id, { foodType })}
            />
            <Switch
              id={`spicy-${item.id}`}
              label="Spicy"
              checked={item.spicy === true}
              onChange={(e) => updateItem(section.id, item.id, { spicy: e.target.checked })}
            />
          </Box>
          <Box className={productChrome.dishAbout}>
            <Textarea
              value={description}
              rows={2}
              placeholder="What guests read under the name (optional)"
              aria-label={`Description for ${item.name.trim() || 'this dish'}`}
              onChange={(e) =>
                updateItem(section.id, item.id, { description: e.target.value.slice(0, 300) })
              }
            />
            <Text
              as="span"
              variant="caption"
              color="secondary"
              className={productChrome.dishAboutCount}
            >
              {`${description.length} / 300`}
            </Text>
          </Box>
        </Box>

        <Box as="section" className={productChrome.dishGroup}>
          <Box className={productChrome.dishGroupHead}>
            <Text as="h3" className={productChrome.dishGroupTitle}>
              Price
            </Text>
            <SegmentedControl<'one' | 'portions'>
              size="sm"
              aria-label="How the dish is priced"
              value={byPortion ? 'portions' : 'one'}
              options={[
                { value: 'one', label: 'One price' },
                { value: 'portions', label: 'By portion' },
              ]}
              onChange={(mode) => {
                if (mode === 'portions' && !byPortion) {
                  // The single price becomes the first portion's, so nothing typed is lost.
                  updateItem(section.id, item.id, {
                    rates: [{ id: '', name: '', price: Number(item.sellingPrice) || 0 }],
                  });
                } else if (mode === 'one' && byPortion) {
                  updateItem(section.id, item.id, {
                    sellingPrice: Number(portions[0]?.price) || Number(item.sellingPrice) || 0,
                    rates: [],
                  });
                }
              }}
            />
          </Box>
          {byPortion ? (
            <Box className={productChrome.dishPortions}>
              <Box className={productChrome.dishPortionsHead} aria-hidden>
                <Text as="span" variant="caption" color="secondary">
                  Portion
                </Text>
                <Text as="span" variant="caption" color="secondary">
                  Price
                </Text>
              </Box>
              {portions.map((rate, i) => (
                <Box
                  // By position, not by `rate.id`: the id is frozen on the first letter typed, and a
                  // key that changes mid-keystroke remounts the row and drops focus.
                  key={i}
                  className={productChrome.dishPortionRow}
                >
                  <Input
                    value={rate.name}
                    onChange={(e) => renamePortion(section.id, item.id, i, e.target.value)}
                    placeholder={i === 0 ? 'Half' : i === 1 ? 'Full' : 'Portion'}
                    aria-label={`Portion ${i + 1} name for ${label}`}
                  />
                  <Box className={productChrome.dishMoney}>
                    <Text as="span" color="secondary" aria-hidden>
                      ₹
                    </Text>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={rate.price || ''}
                      onChange={(e) => repricePortion(section.id, item.id, i, e.target.value)}
                      placeholder="0"
                      aria-label={`Portion ${i + 1} price for ${label}`}
                    />
                  </Box>
                  <IconButton
                    size="sm"
                    label={`Remove portion ${rate.name.trim() || i + 1}`}
                    onClick={() => removePortion(section.id, item.id, i)}
                  >
                    ×
                  </IconButton>
                </Box>
              ))}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={productChrome.dishAddPortion}
                onClick={() => addPortion(section.id, item.id)}
              >
                + Add portion
              </Button>
            </Box>
          ) : (
            <Box className={cn(productChrome.dishMoney, productChrome.dishMoneyOne)}>
              <Text as="span" color="secondary" aria-hidden>
                ₹
              </Text>
              <Input
                id={`dish-price-${item.id}`}
                type="number"
                min={0}
                step="0.01"
                value={item.sellingPrice || ''}
                onChange={(e) =>
                  updateItem(section.id, item.id, { sellingPrice: Number(e.target.value) })
                }
                placeholder="0"
                aria-label="Price"
              />
            </Box>
          )}
        </Box>

        <Box as="section" className={productChrome.dishGroup}>
          <Text as="h3" className={productChrome.dishGroupTitle}>
            Kitchen
          </Text>
          <FormField label="Station" htmlFor={`dish-station-${item.id}`}>
            <StationSelect
              id={`dish-station-${item.id}`}
              value={item.department ?? ''}
              knownStations={knownStations}
              ariaLabel={`Station for ${item.name || 'this item'}`}
              onChange={(next) => updateItem(section.id, item.id, { department: next })}
            />
          </FormField>
          {attachableGroups.length > 0 ? (
            <Box className={productChrome.dishExtras}>
              <Text as="span" weight="semibold">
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
                    aria-label={`${group.name} on ${item.name.trim() || 'this item'}`}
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
        </Box>
      </Box>
    );
  };

  return (
    <Stack gap="md" className={productChrome.menuAdminShell}>
      <PageHeader
        description="Your dishes and prices for Counter and Dine In. Tap a dish to change it."
        actions={
          <Inline gap="sm" flexWrap>
            <Button
              type="button"
              variant="ghost"
              leftIcon={<Icon icon={Settings} size="sm" aria-hidden />}
              onClick={() => setSettingsOpen({ pricesIncludeGst, extraGroups })}
            >
              Menu settings
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSectionDialog({ kind: 'new', sectionId: null, title: '' })}
            >
              + Section
            </Button>
            <Button
              type="button"
              variant="solid"
              disabled={!sections.length || editing !== null}
              onClick={() => {
                const first = displaySections[0] ?? sections[0];
                if (first) openDish(first.id, null);
              }}
            >
              + Dish
            </Button>
          </Inline>
        }
      />

      <Box className={productChrome.menuToolbar}>
        <Box className={productChrome.menuToolbarRow}>
          <Box className={surfaceChrome.searchFilterBar} data-guide={CAFE_MENU_MARKS.search}>
            <Box className={surfaceChrome.searchFilterGrow}>
              <SearchInput
                grow
                flush
                buttonVariant="solid"
                leadingIcon={<Icon icon={Search} size="sm" />}
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search dishes or sections…"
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
          <Text
            variant="caption"
            color="secondary"
            className={productChrome.menuListStats}
            data-guide={CAFE_MENU_MARKS.stats}
          >
            {hasActiveSearch
              ? `${searchResultCount} ${
                  searchResultCount === 1 ? 'match' : 'matches'
                } for “${searchQuery.trim()}”`
              : `${sections.length} ${
                  sections.length === 1 ? 'section' : 'sections'
                } · ${totalItems} ${totalItems === 1 ? 'dish' : 'dishes'}${
                  soldOut ? ` · ${soldOut} sold out` : ''
                } · prices ${pricesIncludeGst ? 'include' : 'plus'} GST`}
          </Text>
        </Box>
        {!hasActiveSearch && sections.length > 1 ? (
          <Box as="nav" aria-label="Sections" className={productChrome.menuSectionChips}>
            {sections.map((section) => {
              const count = section.items.filter((i) => i.name.trim()).length;
              return (
                <Button
                  key={section.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  className={productChrome.menuSectionChip}
                  onClick={() =>
                    document
                      .getElementById(`menu-section-${section.id}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                >
                  {`${section.title.trim() || 'Untitled'} ${count}`}
                </Button>
              );
            })}
          </Box>
        ) : null}
      </Box>

      {error && !editing && !sectionDialog && !settingsOpen ? (
        <Alert variant="danger">{error}</Alert>
      ) : null}

      {sections.length === 0 ? (
        <EmptyState
          title="No menu sections yet"
          description="Make a section like Main course or Drinks, then add its dishes."
          action={
            <Button
              type="button"
              variant="solid"
              onClick={() => setSectionDialog({ kind: 'new', sectionId: null, title: '' })}
            >
              Create first section
            </Button>
          }
        />
      ) : hasActiveSearch && displaySections.length === 0 ? (
        <EmptyState
          title="No dishes found"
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
            const shown = section.items.filter((i) => i.name.trim() || i.sellMode === 'direct');
            const sectionTitle = section.title.trim() || 'Untitled';
            return (
              <Box
                key={section.id}
                id={`menu-section-${section.id}`}
                as="section"
                aria-label={sectionTitle}
                className={productChrome.menuListSection}
              >
                <Box
                  className={productChrome.menuListSectionHead}
                  data-guide={si === 0 ? CAFE_MENU_MARKS.section : undefined}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    className={productChrome.menuListSectionToggle}
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleSectionCollapsed(section.id)}
                    leftIcon={
                      <Icon icon={isCollapsed ? ChevronRight : ChevronDown} size="sm" aria-hidden />
                    }
                  >
                    <Text
                      as="span"
                      weight="semibold"
                      className={productChrome.menuListSectionTitle}
                    >
                      {sectionTitle}
                    </Text>
                    <Text as="span" variant="caption" color="secondary">
                      {shown.length}
                    </Text>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={editing !== null}
                    onClick={() => openDish(section.id, null)}
                    data-guide={si === 0 ? CAFE_MENU_MARKS.add : undefined}
                    aria-label={`Add dish to ${sectionTitle}`}
                  >
                    + Dish
                  </Button>
                  <DotsMenu
                    label={`More for ${sectionTitle}`}
                    items={[
                      {
                        id: 'rename',
                        label: 'Rename section',
                        onSelect: () =>
                          setSectionDialog({
                            kind: 'rename',
                            sectionId: section.id,
                            title: section.title,
                          }),
                      },
                      {
                        id: 'station',
                        label: 'Kitchen station for all its dishes',
                        onSelect: () =>
                          setSectionDialog({
                            kind: 'station',
                            sectionId: section.id,
                            station: shown[0]?.department ?? '',
                          }),
                      },
                      {
                        id: 'stock',
                        label: 'Add a stock item',
                        onSelect: () => setPickerSectionId(section.id),
                      },
                      {
                        id: 'delete',
                        label: 'Delete section',
                        onSelect: () => setSectionDialog({ kind: 'delete', sectionId: section.id }),
                      },
                    ]}
                  />
                </Box>

                {!isCollapsed ? (
                  <Box as="ul" className={productChrome.menuDishList}>
                    {shown.map((item) => (
                      <MenuDishRow
                        key={item.id}
                        item={item}
                        prices={rowPrices(item)}
                        note={rowNote(item)}
                        pending={availabilityPending.has(item.id)}
                        disabled={editing !== null}
                        onOpen={() => openDish(section.id, item.id)}
                        onSale={(available) => void setOnSale(item.id, available)}
                        guideFirst={si === 0 && item.id === firstDishId}
                      />
                    ))}
                    {!shown.length ? (
                      <Text
                        as="li"
                        variant="caption"
                        color="secondary"
                        className={productChrome.menuDishEmpty}
                      >
                        No dishes yet.
                      </Text>
                    ) : null}
                  </Box>
                ) : null}
              </Box>
            );
          })}
        </Box>
      )}

      <Drawer
        open={editing !== null && editingItem !== null}
        side="right"
        size="lg"
        labelledBy="menu-dish-title"
        onClose={() => closeDish()}
      >
        {editing && editingItem && editingSection ? (
          <Box className={productChrome.menuDishPanel}>
            <Box className={productChrome.menuDishPanelHead}>
              {editingItem.sellMode === 'direct' ? null : (
                <DishPhotoTile
                  item={editingItem}
                  canUpload={canApprove}
                  onChange={(patch) => updateItem(editingSection.id, editingItem.id, patch)}
                  onUploadingChange={trackUpload}
                />
              )}
              <Box className={productChrome.dishHeadText}>
                <Text as="h2" id="menu-dish-title" className={productChrome.dishHeadName}>
                  {editing.isNew && !editingItem.name.trim()
                    ? 'New dish'
                    : editingItem.name.trim() || 'Dish'}
                </Text>
                <Text variant="caption" color="secondary" className={productChrome.dishHeadSection}>
                  {editingSection.title.trim() || 'Untitled'}
                </Text>
                <Switch
                  id={`dish-sale-${editingItem.id}`}
                  label={editingItem.available !== false ? 'On sale' : 'Sold out'}
                  checked={editingItem.available !== false}
                  onChange={() =>
                    updateItem(editingSection.id, editingItem.id, {
                      available: editingItem.available === false,
                    })
                  }
                />
              </Box>
              <IconButton label="Close" onClick={() => closeDish()}>
                ×
              </IconButton>
            </Box>
            <Box className={productChrome.menuDishPanelBody}>
              {error ? <Alert variant="danger">{error}</Alert> : null}
              {dishFields(editingSection, editingItem)}
            </Box>
            <Box className={productChrome.menuDishPanelFoot}>
              <Button
                type="button"
                variant="ghost"
                className={productChrome.dishDelete}
                leftIcon={<Icon icon={Trash2} size="sm" aria-hidden />}
                disabled={isSaving}
                onClick={() => (editing.isNew ? void deleteDish() : setDeletingDish(true))}
              >
                {editing.isNew ? 'Discard' : 'Delete dish'}
              </Button>
              <Inline gap="sm">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving}
                  onClick={() => closeDish()}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="solid"
                  loading={isSaving}
                  disabled={
                    isSaving ||
                    uploads > 0 ||
                    !isDirty ||
                    (editingItem.sellMode !== 'direct' && !editingItem.name.trim())
                  }
                  onClick={() => void saveDish()}
                >
                  {isSaving ? 'Saving…' : uploads > 0 ? 'Photo uploading…' : 'Save dish'}
                </Button>
              </Inline>
            </Box>
          </Box>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={deletingDish}
        title="Delete this dish?"
        message={`Delete ${editingItem?.name.trim() || 'this dish'} from the menu?`}
        confirmLabel="Delete"
        onCancel={() => setDeletingDish(false)}
        onConfirm={() => {
          setDeletingDish(false);
          void deleteDish();
        }}
      />
      <ConfirmDialog
        open={discarding}
        title="Discard your changes?"
        message={`Your changes to ${editingItem?.name.trim() || 'this dish'} are not saved.`}
        confirmLabel="Discard"
        onCancel={() => setDiscarding(false)}
        onConfirm={discardDish}
      />

      {sectionDialog && sectionDialog.kind !== 'delete' ? (
        <Modal open onClose={() => setSectionDialog(null)} size="sm" phoneSheet>
          <Modal.Header
            title={
              sectionDialog.kind === 'new'
                ? 'New section'
                : sectionDialog.kind === 'rename'
                ? 'Rename section'
                : 'Kitchen station'
            }
            onClose={() => setSectionDialog(null)}
          />
          <Modal.Body>
            {sectionDialog.kind === 'station' ? (
              <Stack gap="sm">
                <Text variant="caption" color="secondary">
                  Every dish in this section sends its ticket here. You can still change one dish.
                </Text>
                <StationSelect
                  value={sectionDialog.station}
                  knownStations={knownStations}
                  ariaLabel="Station for the section"
                  onChange={(station) => setSectionDialog({ ...sectionDialog, station })}
                />
              </Stack>
            ) : (
              <FormField label="Section name" htmlFor="menu-section-name" required>
                <Input
                  id="menu-section-name"
                  value={sectionDialog.title}
                  autoFocus
                  placeholder="Main course, Drinks…"
                  onChange={(e) => setSectionDialog({ ...sectionDialog, title: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void submitSectionDialog();
                    }
                  }}
                />
              </FormField>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline" onClick={() => setSectionDialog(null)}>
              Cancel
            </Button>
            <Button
              loading={isSaving}
              disabled={sectionDialog.kind !== 'station' && !sectionDialog.title.trim()}
              onClick={() => void submitSectionDialog()}
            >
              {sectionDialog.kind === 'new' ? 'Add and add its first dish' : 'Save'}
            </Button>
          </Modal.Footer>
        </Modal>
      ) : null}
      <ConfirmDialog
        open={sectionDialog?.kind === 'delete'}
        title="Delete section?"
        message={`Delete ${
          sections.find((x) => x.id === sectionDialog?.sectionId)?.title.trim() || 'this section'
        } and all its dishes?`}
        confirmLabel="Delete"
        onCancel={() => setSectionDialog(null)}
        onConfirm={() => void submitSectionDialog()}
      />

      {settingsOpen ? (
        <Modal
          open
          onClose={() => {
            setPricesIncludeGst(settingsOpen.pricesIncludeGst);
            setExtraGroups(settingsOpen.extraGroups);
            setSettingsOpen(null);
          }}
          size="md"
        >
          <Modal.Header title="Menu settings" />
          <Modal.Body>
            <Stack gap="lg">
              <Stack gap="xs">
                <Switch
                  label="Menu prices include GST"
                  checked={pricesIncludeGst}
                  onChange={() => setPricesIncludeGst((prev) => !prev)}
                />
                <Text variant="caption" color="secondary">
                  {pricesIncludeGst
                    ? 'A price of ₹120 is what the customer pays; the GST inside it is shown on the bill.'
                    : 'GST is added on top of the price: ₹120 plus GST. Bills already open keep how they were priced.'}
                </Text>
              </Stack>
              <ExtraGroupsEditor groups={extraGroups ?? []} onChange={setExtraGroups} />
              {error ? <Alert variant="danger">{error}</Alert> : null}
            </Stack>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="outline"
              onClick={() => {
                setPricesIncludeGst(settingsOpen.pricesIncludeGst);
                setExtraGroups(settingsOpen.extraGroups);
                setSettingsOpen(null);
              }}
            >
              Cancel
            </Button>
            <Button
              loading={isSaving}
              disabled={isSaving || !isDirty}
              onClick={() => void handleSave().then((ok) => ok && setSettingsOpen(null))}
            >
              Save settings
            </Button>
          </Modal.Footer>
        </Modal>
      ) : null}

      <StockItemPicker
        open={pickerSectionId !== null}
        lots={lots}
        linkedIds={linkedIds}
        loadError={lotsError}
        onPick={(lot) => {
          if (!pickerSectionId) return;
          const sectionId = pickerSectionId;
          setPickerSectionId(null);
          const next = sections.map((x) =>
            x.id !== sectionId
              ? x
              : {
                  ...x,
                  items: [
                    ...x.items.filter((i) => i.name.trim() || i.sellMode === 'direct'),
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
                },
          );
          void handleSave({ sections: next });
        }}
        onClose={() => setPickerSectionId(null)}
      />
    </Stack>
  );
}
