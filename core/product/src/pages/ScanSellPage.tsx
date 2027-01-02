import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
  Fragment,
  ChangeEvent,
  type ReactNode,
} from 'react';
import {
  useNavigate,
  useLocation,
  useSearchParams,
  Link,
  type NavigateOptions,
} from 'react-router';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  ConfirmDialog,
  EmptyState,
  FormField,
  Grid,
  IconButton,
  Inline,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Stack,
  TableBody,
  TableHead,
  Text,
  AsideLayout,
  SearchDropdown,
  SearchDropdownScroll,
  SegmentedControl,
  DenseTable,
  DenseTableSurface,
  DenseTableRow,
  DenseTableHeaderCell,
  DenseTableCell,
  denseTableClassNames,
  cn,
  productChrome,
  shellChrome,
  surfaceChrome,
  ViewModeToggle,
  EntryLayoutSwitch,
  StickyActionBar,
  useEntryLayout,
  Icon,
} from '@inventory-platform/ui-kit';
import type { BadgeVariant } from '@inventory-platform/ui-kit';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  Banknote,
  Barcode,
  Building2,
  Calendar,
  ClipboardList,
  Gift,
  Hash,
  IndianRupee,
  Loader2,
  MapPin,
  Package,
  Percent,
  Receipt,
  Tag,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import { inventoryApi, resolveInventoryDocumentId } from '../api/inventory.api';
import { unsentCancellationOnly, unsentLineCount } from '../lib/unsentCancellationOnly';
import { tableMainAction } from '../lib/tableMainAction';
import { canEditAnyPriceField, priceEditPath } from '../lib/priceEdit';
import type { FacetValue } from '../model/search.types';
import { CompanyChips, chipIndexForKey, visibleCompanyChips } from '../ui/search/CompanyChips';
import { cartApi } from '../api/cart.api';
import { estimatesApi } from '../api/estimates.api';
import {
  ESTIMATES_LIST_PATH,
  estimateWorkspaceHref,
  isEstimateListPath,
  isEstimateWorkspaceSearch,
  isLegacyEstimateWorkspacePath,
} from '../lib/estimatePaths';
import { rememberOpenQuotationId, readOpenQuotationId } from '../lib/sellSession';
import { useNormalSellBills } from '../queries/tableBills.queries';
import { createSaveQueue } from '../lib/saveQueue';
import {
  DINE_IN_PATH,
  canLeaveTable,
  customerRequest,
  hasCustomerDetails,
  isAnotherCustomer,
  isBillClosedError,
  readTableContext,
  sameCustomer,
  tableCheckoutHref,
  tablePageHref,
  type BillCustomer,
  type TableContext,
  type TableSellHost,
} from '../lib/tableSell';
import { keepSellCatalog, keptSellCatalog } from '../lib/sellCatalogPreload';
import {
  getCartAvailableBaseCount,
  getShopAvailableBaseCount,
  getShopAvailableDisplayCount,
} from '../lib/inventoryAvailability';
import { CARD_SURFACE_IDS, type ResolvedCardLayout } from '../model/cardLayout.types';
import {
  allowAll,
  hideSensitivePolicy,
  type FieldVisibilityPolicy,
} from '../cardLayout/fieldVisibility';
import { useSurfaceCardLayout } from '../cardLayout/useSurfaceCardLayout';
import { CardLayoutBody } from '../ui/cardLayout/CardLayoutBody';
import { sellCatalogApi } from '../api/sell-catalog.api';
import { pricingClient } from '../api/pricing-client.api';
import { gstAmountRowLabel, uniqueGstRateLabel } from '../lib/gstRateLabel';
import { pickDirectAddMatch } from '../lib/scanDirectAdd';
import { buildCartLineTaxIndex, formatGstRate } from '../lib/cartLineTax';
import type {
  AddToCartDto,
  AvailableUnit,
  BillingMode,
  InventoryItem,
  CartResponse,
  CheckoutItemResponse,
  QuotationSummary,
  SaleLineTax,
} from '@inventory-platform/product/types';
import type { PricingResponse } from '@inventory-platform/contracts';
import type { CustomerResponse } from '@inventory-platform/user/types';
import type {
  MenuChoice,
  MenuItem,
  MenuRate,
  SellCatalog,
} from '@inventory-platform/product/types';
import {
  inventoryLotIdFromSellableRef,
  inventorySellableRef,
  lineSellableRef,
  menuSellableRefWithChoices,
  menuItemIdFromSellableRef,
} from '@inventory-platform/product/types';
import { CartQtyStepper } from '@inventory-platform/ui-kit';
import {
  scanSellPageShell,
  scanSellCafePageShell,
  scanSellCafePanelShell,
  scanSellCafePanelKeysStyle,
  searchRowStyle,
  searchRowCafeStyle,
  searchInputWrapperStyle,
  searchInputWrapperFocusedStyle,
  searchInputStyle,
  dropdownListStyle,
  dropdownItemStyle,
  dropdownItemHighlightedStyle,
  dropdownItemNameStyle,
  dropdownFooterStyle,
  cartSectionStyle,
  cartSectionBodyStyle,
  cartItemsStyle,
  itemEditFieldsStyle,
  itemPriceBlockStyle,
  itemSellingPriceInputStyle,
  itemAdditionalInputStyle,
  itemRateSelectStyle,
  itemUnitSelectStyle,
  itemSaleRowInlineStyle,
  cartActionsStyle,
  customerBlockStyle,
  customerBlockCafeStyle,
  customerToggleStyle,
  customerToggleValueStyle,
  customerToggleIconStyle,
  customerFormStyle,
  detailModalContentStyle,
  detailModalHeaderStyle,
  detailModalBodyStyle,
  detailModalSectionStyle,
  detailModalSectionFlushStyle,
  detailPriceValueStyle,
  detailMrpValueStyle,
  detailTotalValueStyle,
  cafeSellWorkspaceStyle,
  cafePickerColumnStyle,
  cafePickerSectionStyle,
  cafeOrderColumnStyle,
  cafeOrderPanelStyle,
  cafeOrderPanelBodyStyle,
  cafeOrderHeaderStyle,
  cafeOrderHeaderTitleStyle,
  cafeOrderListStyle,
  cafeOrderEmptyStyle,
  cafeAnalyticsStyle,
  cafeCatalogHostStyle,
  cafeCheckoutActionsStyle,
  cafeCheckoutBarStyle,
  cafeCheckoutMinorStyle,
  cafeCheckoutTotalsStyle,
  cafePaneBarStyle,
  cafeCheckoutTotalRowStyle,
  cafeCheckoutTotalValueStyle,
  cafeCheckoutPayBtnStyle,
  cartLineFlushStyle,
  cartLineActiveStyle,
  lineTotalAmountStyle,
  microLabelStyle,
} from '../ui/scanSellStyles';
import { CafeSellCatalogPanel } from '../ui/CafeSellCatalogPanel';
import { ScanSellMenuCartLine } from '../ui/ScanSellMenuCartLine';
import { ScanSellShortcutBar } from '../ui/ScanSellShortcutBar';
import { scanSellEntryView } from '../lib/scanSellView';
import { ScanSellCafeStockLine } from '../ui/ScanSellCafeStockLine';
import {
  useNotify,
  useAuthStore,
  useShopAccessStore,
  useShopCapabilitiesStore,
  useVerticalSchemaStore,
} from '@inventory-platform/session';
import {
  KEYBOARD_NAV_ATTR,
  KEYBOARD_NAV_SKIP,
  VerticalSellActions,
  type SellActionControls,
  type SellActionCounter,
  isScanSellHidePurchaseKey,
  shouldSkipScanSellHidePurchaseKey,
} from '@inventory-platform/routing';
import {
  PageKeyStrip,
  usePageGuide,
  usePageShortcuts,
  type PageShortcut,
} from '@inventory-platform/shell';
import {
  CAFE_ESTIMATE_GUIDE_ID,
  CAFE_ESTIMATE_MARKS,
  CAFE_SELL_GUIDE_ID,
  CAFE_SELL_MARKS,
  ESTIMATE_WORKSPACE_GUIDE_ID,
  ESTIMATE_WORKSPACE_GUIDE_STEPS,
  ESTIMATE_WORKSPACE_MARKS,
  SCAN_SELL_GUIDE_ID,
  SCAN_SELL_GUIDE_STEPS,
  SCAN_SELL_MARKS,
  cafeEstimateGuideSteps,
  cafeSellGuideSteps,
} from '../lib/pageGuides';
import {
  formatInventoryExpiryDate,
  hasInventoryExpiryDate,
  getExtensionFieldString,
  sortInventoryByExpirySoonest,
} from '@inventory-platform/schema';
import {
  useCustomerProductHistory,
  CustomerProductHistoryHint,
  shouldShowCustomerHistorySubrow,
  PrintInvoiceModal,
  PendingCustomerSellFlow,
  SaleChargesFields,
} from '../ui';
import { CustomerBalanceTag } from '../ui/CustomerBalanceTag';
import { CustomerSearchPanel } from '../ui/CustomerSearchPanel';
import { ScanSellQuotationStack } from '../ui/ScanSellQuotationStack';
import { TableSellHeader } from '../ui/TableSellHeader';
import { SchemeInput, type SchemeTypeCart } from '../ui/scheme';
import { RatePicker } from '../ui/scanSell';
import { PhoneScannerButton, PhoneScannerDialog } from '../ui/scanSell/PhoneScanner';
import { usePhoneScannerLink } from '../queries/phoneScanner.queries';
import {
  appliedRateNamesByLine,
  buildRateOptions,
  clearDiscountOverride,
  lineSaleDiscountFromResponse,
  pickedRuleRateName,
  prunePickedRateNames,
  ratePickRequest,
  saleDiscountToSend,
  selectedRateValue,
  type RateOption,
} from '../lib/scanSellRatePick';
import type { CustomerPartyType } from '@inventory-platform/user/types';
import { GUEST_CUSTOMER_LABEL, isDefaultGuestCustomerName } from '../lib/customerDisplay';

export function meta() {
  return [
    { title: 'Scan and Sell - StockKart' },
    { name: 'description', content: 'Speed up sales with barcode scanning' },
  ];
}

/** Header chip for the customer section — hide backend general placeholder name. */
function customerSectionSummary(name: string, phone: string): string {
  if (isDefaultGuestCustomerName(name)) {
    return '';
  }
  return name.trim() || phone.trim();
}

/** True when a cart/checkout line represents a cafe menu item (not direct inventory). */
function isMenuLine(line: CheckoutItemResponse): boolean {
  if (line.sellMode === 'menu') return true;
  if (line.menuItemId?.trim()) return true;
  return menuItemIdFromSellableRef(lineSellableRef(line)) != null;
}

/**
 * Rate options for the price selector: MRP / PTR / Cost then the batch's rates as the API sent
 * them (rule rates keep their terms and GST mode). Shown for every shop, rules or not: MRP / PTR /
 * Cost picks send their system name, which also puts a line back on the batch's own terms.
 */
function getRateOptions(item: InventoryItem, pricing?: PricingResponse | null): RateOption[] {
  return buildRateOptions({
    maximumRetailPrice: pricing?.maximumRetailPrice ?? item.maximumRetailPrice,
    priceToRetail: pricing?.priceToRetail ?? item.priceToRetail,
    costPrice: pricing?.costPrice ?? item.costPrice,
    rates: pricing?.rates ?? item.rates ?? [],
  });
}

interface CartItem {
  lineRef?: string | null;
  inventoryItem: InventoryItem;
  unit: string;
  baseQuantity: number;
  unitFactor: number;
  availableUnits: AvailableUnit[];
  quantity: number;
  price: number;
  schemeType?: SchemeTypeCart | null;
  schemePayFor?: number | null;
  schemeFree?: number | null;
  schemePercentage?: number | null;
}

function resolveInventoryBaseUnit(
  inv: Pick<InventoryItem, 'baseUnit' | 'uqc' | 'unitConversions' | 'packUnitUqc'>,
  availableUnits?: AvailableUnit[],
): string {
  const direct = inv.baseUnit?.trim();
  if (direct) return direct;
  const fromAvail = availableUnits?.find((u) => u.baseUnit)?.unit?.trim();
  if (fromAvail) return fromAvail;
  if (inv.uqc?.trim()) return inv.uqc.trim();
  return 'UNT';
}

/** e.g. "1 BTL = 50 MLT" when pack conversion is configured. */
function formatPackConversionLabel(
  inv: Pick<InventoryItem, 'baseUnit' | 'uqc' | 'unitConversions' | 'unitsPerPack' | 'packUnitUqc'>,
  availableUnits?: AvailableUnit[],
): string | null {
  const base = resolveInventoryBaseUnit(inv, availableUnits);
  const packUnit = inv.unitConversions?.unit?.trim() ?? inv.packUnitUqc?.trim() ?? null;
  const factor = inv.unitConversions?.factor ?? inv.unitsPerPack ?? null;
  if (!packUnit || factor == null || factor <= 1) return null;
  if (packUnit.toUpperCase() === base.toUpperCase()) return null;
  return `1 ${packUnit} = ${factor} ${base}`;
}

function formatCartPackagingMeta(cartItem: CartItem): string {
  const inv = cartItem.inventoryItem;
  const units = cartItem.availableUnits;
  const conv = formatPackConversionLabel(inv, units);
  const base = resolveInventoryBaseUnit(inv, units);
  const qty = cartItem.quantity;
  const unit = cartItem.unit;
  const baseQty = cartItem.baseQuantity;
  const line =
    baseQty !== qty || unit.toUpperCase() !== base.toUpperCase()
      ? `${qty} ${unit} (${baseQty} ${base})`
      : `${qty} ${unit}`;
  return conv ? `${conv} · ${line}` : line;
}

/** Format purchase scheme from inventory (registration) for the read-only hint above the sale scheme field. */
function formatPurchaseSchemeLabel(inv: InventoryItem): string {
  const schemeType = inv.purchaseSchemeType;
  const schemePercentage = inv.purchaseSchemePercentage;
  const schemePayFor = inv.purchaseSchemePayFor;
  const schemeFree = inv.purchaseSchemeFree;
  if (schemeType === 'PERCENTAGE' && schemePercentage != null) {
    return `${schemePercentage}%`;
  }
  if (schemePayFor != null || schemeFree != null) {
    return `${schemePayFor ?? 0} + ${schemeFree ?? 0}`;
  }
  return '—';
}

/**
 * What the line is billed before tax, mirroring CheckoutService: a percentage scheme cuts the
 * price per unit, a pay-for/free scheme cuts the billable quantity, and the sale DISC comes off
 * whatever is left. Without this the row read price x quantity, so a discount or a scheme only
 * showed up once it reached the bill totals.
 */
function cartLineNetAmount(item: CartItem, additionalDiscount: number | null): number {
  const price =
    item.schemeType === 'PERCENTAGE' && item.schemePercentage
      ? item.price * (1 - item.schemePercentage / 100)
      : item.price;

  const payFor = item.schemePayFor ?? 0;
  const free = item.schemeFree ?? 0;
  const billableQty =
    item.schemeType === 'FIXED_UNITS' && payFor > 0 && free >= 0 && payFor + free > 0
      ? (item.quantity * payFor) / (payFor + free)
      : item.quantity;

  const gross = price * billableQty;
  return additionalDiscount ? gross * (1 - additionalDiscount / 100) : gross;
}

/** Purchase additional discount from product registration only — never the sale DISC input. */
function getPurchaseAdditionalDiscount(inv: InventoryItem): number | null {
  return inv.purchaseAdditionalDiscount ?? null;
}

interface CartLineMarginFigures {
  costTotal: number | null;
  profit: number | null;
  marginPercent: number | null;
}

/** "Total ₹112.79 (incl. 5% GST)" under a cart line; nothing on an untaxed bill or an older API. */
function CartLineTax({ tax }: { tax: SaleLineTax | null }) {
  if (tax?.totalAmount == null) return null;
  const gst = tax.ratePercent > 0 ? ` (incl. ${formatGstRate(tax.ratePercent)}% GST)` : '';
  return (
    <Text variant="caption" color="secondary">
      Total ₹{tax.totalAmount.toFixed(2)}
      {gst}
    </Text>
  );
}

/**
 * Per-line cost, profit and margin keyed by inventory id. These are read rather than recomputed:
 * the server measures margin against landed cost, and a line that disagreed with the bill total
 * sitting next to it would be worse than showing nothing.
 */
function buildCartLineMarginIndex(
  cartData: CartResponse | null,
): Map<string, CartLineMarginFigures> {
  const index = new Map<string, CartLineMarginFigures>();
  for (const line of cartData?.items ?? []) {
    const inventoryId = line.inventoryId;
    if (!inventoryId) continue;
    const figures: CartLineMarginFigures = {
      costTotal: line.costTotal ?? null,
      profit: line.profit ?? null,
      marginPercent: line.marginPercent ?? null,
    };
    if (figures.costTotal == null && figures.profit == null && figures.marginPercent == null) {
      continue;
    }
    index.set(inventoryId, figures);
  }
  return index;
}

function CartQuantityInput({
  id,
  value,
  onCommit,
  onEnterCommit,
  disabled,
}: {
  id?: string;
  value: number;
  onCommit: (newQty: number) => Promise<void>;
  /** Enter committed (as opposed to leaving the field): the page returns focus to the scan box. */
  onEnterCommit?: () => void;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState(value.toString());
  // Enter commits and then blurs, and the blur would commit a second time. The first commit's
  // response resets the draft from the server in between, so that second call posted the value
  // the server already had and overwrote the one just typed.
  const skipNextBlurCommitRef = useRef(false);
  // While the field has focus the draft is the user's, not the server's: a response arriving
  // mid-typing used to overwrite what was being entered, and then blur would post that back.
  const focusedRef = useRef(false);

  useEffect(() => {
    if (focusedRef.current) return;
    setDraft(value.toString());
  }, [value]);

  const commit = async () => {
    const qty = Number(draft);

    if (!qty || qty <= 0 || qty === value) {
      setDraft(value.toString());
      return;
    }

    try {
      await onCommit(qty);
    } catch {
      setDraft(value.toString());
    }
  };

  return (
    <Input
      id={id}
      type="number"
      value={draft}
      min={1}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => {
        focusedRef.current = true;
        e.currentTarget.select();
      }}
      onBlur={() => {
        focusedRef.current = false;
        if (skipNextBlurCommitRef.current) {
          skipNextBlurCommitRef.current = false;
          return;
        }
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          skipNextBlurCommitRef.current = true;
          void commit().then(() => onEnterCommit?.());
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function CartSellingPriceInput({
  id,
  value,
  onCommit,
  onEnterCommit,
  disabled,
}: {
  id?: string;
  /** Enter committed: the page returns focus to the scan box. */
  onEnterCommit?: () => void;
  value: number;
  onCommit: (value: number) => void;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState(value.toFixed(2));
  // Enter commits and then blurs, and the blur would commit a second time. The first commit's
  // response resets the draft from the server in between, so that second call posted the value
  // the server already had and overwrote the one just typed.
  const skipNextBlurCommitRef = useRef(false);
  // While the field has focus the draft is the user's, not the server's: a response arriving
  // mid-typing used to overwrite what was being entered, and then blur would post that back.
  const focusedRef = useRef(false);

  useEffect(() => {
    if (focusedRef.current) return;
    setDraft(value.toFixed(2));
  }, [value]);

  const commit = () => {
    const trimmed = draft.trim();
    const num = parseFloat(trimmed);
    if (isNaN(num) || num < 0) {
      setDraft(value.toFixed(2));
      return;
    }
    onCommit(num);
  };

  return (
    <Input
      id={id}
      type="number"
      className={itemSellingPriceInputStyle}
      value={draft}
      min={0}
      step={0.01}
      disabled={disabled}
      onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={() => {
        focusedRef.current = false;
        if (skipNextBlurCommitRef.current) {
          skipNextBlurCommitRef.current = false;
          return;
        }
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          skipNextBlurCommitRef.current = true;
          commit();
          e.currentTarget.blur();
          onEnterCommit?.();
        }
      }}
    />
  );
}

function CartAdditionalDiscountInput({
  id,
  value,
  onCommit,
  disabled,
}: {
  id?: string;
  value: number | null;
  onCommit: (value: number | null) => void;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState(value !== null && value !== undefined ? value.toString() : '');
  // Enter commits and then blurs, and the blur would commit a second time. The first commit's
  // response resets the draft from the server in between, so that second call posted the value
  // the server already had and overwrote the one just typed.
  const skipNextBlurCommitRef = useRef(false);
  // While the field has focus the draft is the user's, not the server's: a response arriving
  // mid-typing used to overwrite what was being entered, and then blur would post that back.
  const focusedRef = useRef(false);

  useEffect(() => {
    if (focusedRef.current) return;
    const next = value !== null && value !== undefined ? value.toString() : '';
    setDraft(next);
  }, [value]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      onCommit(null);
      return;
    }
    const num = parseFloat(trimmed);
    // Allow -100 to 100: negative = markup (profit), positive = discount
    if (isNaN(num) || num < -100 || num > 100) {
      setDraft(value !== null && value !== undefined ? value.toString() : '');
      return;
    }
    onCommit(num);
  };

  return (
    <Input
      id={id}
      type="number"
      className={itemAdditionalInputStyle}
      value={draft}
      placeholder="0"
      min={-100}
      max={100}
      step={0.01}
      disabled={disabled}
      onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={() => {
        focusedRef.current = false;
        if (skipNextBlurCommitRef.current) {
          skipNextBlurCommitRef.current = false;
          return;
        }
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          skipNextBlurCommitRef.current = true;
          commit();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function SummaryRow({ label, value, total }: { label: string; value: string; total?: boolean }) {
  if (total) {
    return (
      <Inline justify="between" align="end" width="full" className={productChrome.summaryRowTotal}>
        <Text as="span" className={productChrome.summaryRowTotalLabel}>
          {label}
        </Text>
        <Text as="span" className={productChrome.summaryRowTotalValue}>
          {value}
        </Text>
      </Inline>
    );
  }
  return (
    <Inline justify="between" width="full" className={productChrome.summaryRow}>
      <Text variant="caption" color="secondary">
        {label}
      </Text>
      <Text weight="medium">{value}</Text>
    </Inline>
  );
}

/**
 * Thin-margin threshold, matching the `lowMarginThreshold` default in ProfitAnalyticsService so a
 * line flagged amber at the counter is the same line the profit report calls low-margin.
 */
const LOW_MARGIN_PERCENT = 10;

function marginBadgeVariant(marginPercent: number): BadgeVariant {
  if (marginPercent < 0) return 'danger';
  if (marginPercent < LOW_MARGIN_PERCENT) return 'warning';
  return 'success';
}

/**
 * Per-line margin: the percentage carries the signal as a colour-coded badge, with cost and profit
 * demoted to a caption. Purchase-side figures, so callers gate it on the same `~` toggle as the
 * bill-level Margins block — the point of that key is keeping cost off a customer-facing screen.
 *
 * `compact` is for grid view, where a column header already names the figure: the percentage
 * without the word "margin", and under it the profit alone (cost and profit together wrap the
 * cell into an unreadable stack, and profit is the one read at the counter).
 */
function CartLineMargin({
  figures,
  compact,
}: {
  figures: CartLineMarginFigures | null;
  compact?: boolean;
}) {
  if (!figures) return null;
  const { marginPercent } = figures;
  if (compact) {
    if (marginPercent == null && figures.profit == null) return null;
    return (
      <Stack gap="xs" align="start">
        {marginPercent != null ? (
          <Badge variant={marginBadgeVariant(marginPercent)}>{marginPercent.toFixed(1)}%</Badge>
        ) : null}
        {figures.profit != null ? (
          <Text variant="caption" color="secondary">
            Profit ₹{figures.profit.toFixed(2)}
          </Text>
        ) : null}
      </Stack>
    );
  }
  const detail: string[] = [];
  if (figures.costTotal != null) detail.push(`Cost ₹${figures.costTotal.toFixed(2)}`);
  if (figures.profit != null) detail.push(`Profit ₹${figures.profit.toFixed(2)}`);
  if (marginPercent == null && detail.length === 0) return null;
  return (
    <Inline gap="sm" align="center" flexWrap>
      {marginPercent != null ? (
        <Badge variant={marginBadgeVariant(marginPercent)}>
          {marginPercent.toFixed(1)}% margin
        </Badge>
      ) : null}
      {detail.length > 0 ? (
        <Text variant="caption" color="secondary">
          {detail.join(' · ')}
        </Text>
      ) : null}
    </Inline>
  );
}

function DetailField({
  icon,
  label,
  children,
  pricing,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  pricing?: boolean;
}) {
  return (
    <Inline
      gap="sm"
      align="start"
      className={cn(productChrome.detailCard, pricing && productChrome.detailCardPricing)}
    >
      <Box className={productChrome.detailCardIcon} aria-hidden>
        <Icon icon={icon} size="sm" />
      </Box>
      <Stack gap="xs" flex="1" minWidth="0">
        <Text variant="caption" color="secondary" weight="semibold">
          {label}
        </Text>
        <Text weight="medium">{children}</Text>
      </Stack>
    </Inline>
  );
}

function DetailSectionHeader({ icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <Box className={productChrome.detailSectionHeader}>
      <Box className={productChrome.detailSectionIcon} aria-hidden>
        <Icon icon={icon} size="sm" />
      </Box>
      <Text variant="heading3">{title}</Text>
    </Box>
  );
}

const SCAN_SELL_SEARCH_PAGE_SIZE = 8;

function ProductSearchBlock({
  searchQuery,
  setSearchQuery,
  isSearching,
  isLoadingMore,
  showSearchDropdown,
  searchResults,
  searchTotalItems,
  hasMoreResults,
  onSearch,
  onLoadMore,
  placeholder,
  autoFocus,
  onAddToCart,
  addDisabled,
  rowClassName,
  searchWrapperRef,
  cardLayoutFor,
  cardVisibility,
  companies,
  selectedCompany,
  onSelectCompany,
  inputRef,
  highlightIndex,
  onHighlightMove,
  onEscape,
  trailingAction,
}: {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  isSearching: boolean;
  isLoadingMore?: boolean;
  showSearchDropdown: boolean;
  searchResults: InventoryItem[];
  searchTotalItems: number;
  hasMoreResults: boolean;
  onSearch: () => void;
  onLoadMore: () => void;
  placeholder: string;
  /** Company counts from the last search; chips show when more than one company matched (R7.2). */
  companies?: readonly FacetValue[];
  selectedCompany?: string | null;
  onSelectCompany?: (company: string | null) => void;
  autoFocus?: boolean;
  onAddToCart: (item: InventoryItem, price?: number) => void;
  addDisabled: (item: InventoryItem) => boolean;
  rowClassName?: string;
  searchWrapperRef?: React.RefObject<HTMLDivElement | null>;
  /** Resolved Scan & Sell card layout for an item (from `useSurfaceCardLayout`). */
  cardLayoutFor: (item: InventoryItem) => ResolvedCardLayout;
  /** Hides shop-internal figures while "hide purchase details" is on. */
  cardVisibility: FieldVisibilityPolicy;
  /** The scan box itself, so the page can give it focus back after every action. */
  inputRef?: React.RefObject<HTMLInputElement | null>;
  /** Result the keyboard is on while the list is open; -1 = none. */
  highlightIndex?: number;
  /** ArrowDown (+1) / ArrowUp (-1) in the scan box while the list is open. */
  onHighlightMove?: (delta: number) => void;
  /** Esc in the scan box: close the list (the page decides what else). */
  onEscape?: () => void;
  /** Extra control after the Search button (the phone scanner on Scan & Sell). */
  trailingAction?: ReactNode;
}) {
  const [searchFocused, setSearchFocused] = useState(false);
  const highlightedId =
    showSearchDropdown && highlightIndex != null && highlightIndex >= 0
      ? searchResults[highlightIndex]?.id
      : undefined;

  return (
    <Box
      position="relative"
      width="full"
      className={cn(searchRowStyle, rowClassName)}
      ref={searchWrapperRef}
      data-guide={SCAN_SELL_MARKS.search}
      // The dashboard's Enter-moves-to-next-field navigator must leave the scan box alone: Enter
      // here means "search / add", and the next field would be a cart line's price.
      {...{ [KEYBOARD_NAV_ATTR]: KEYBOARD_NAV_SKIP }}
      onFocusCapture={() => setSearchFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setSearchFocused(false);
        }
      }}
    >
      <Inline
        gap="sm"
        align="center"
        width="full"
        className={cn(searchInputWrapperStyle, searchFocused && searchInputWrapperFocusedStyle)}
      >
        <Input
          ref={inputRef}
          type="text"
          className={searchInputStyle}
          placeholder={placeholder}
          value={searchQuery}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onSearch();
              return;
            }
            if (showSearchDropdown && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              e.preventDefault();
              onHighlightMove?.(e.key === 'ArrowDown' ? 1 : -1);
              return;
            }
            if (e.key === 'Escape' && showSearchDropdown) {
              e.preventDefault();
              e.stopPropagation();
              onEscape?.();
            }
          }}
          // Stays enabled while a search runs: a disabled field drops focus, and the next scan
          // would be typed into nothing.
          autoFocus={autoFocus}
          aria-expanded={showSearchDropdown}
          aria-haspopup="listbox"
          aria-controls="search-results-list"
          aria-activedescendant={highlightedId ? `search-result-${highlightedId}` : undefined}
        />
        <Button type="button" variant="solid" disabled={isSearching} onClick={onSearch}>
          {isSearching ? 'Searching…' : 'Search'}
        </Button>
        {trailingAction}
      </Inline>
      {showSearchDropdown ? (
        <SearchDropdown id="search-results-list" role="listbox">
          {isSearching && searchResults.length === 0 ? (
            <Box padding="md" textAlign="center">
              <Text color="secondary">Searching…</Text>
            </Box>
          ) : searchResults.length === 0 ? (
            <>
              {companies && onSelectCompany && selectedCompany ? (
                <CompanyChips
                  companies={companies}
                  selected={selectedCompany}
                  onSelect={onSelectCompany}
                  disabled={isSearching}
                  className={dropdownFooterStyle}
                />
              ) : null}
              <Box padding="md" textAlign="center">
                <Text color="secondary">No products found</Text>
              </Box>
            </>
          ) : (
            <>
              {companies && onSelectCompany ? (
                <CompanyChips
                  companies={companies}
                  selected={selectedCompany ?? null}
                  onSelect={onSelectCompany}
                  disabled={isSearching}
                  className={dropdownFooterStyle}
                />
              ) : null}
              <SearchDropdownScroll>
                <Stack as="ul" gap="none" className={dropdownListStyle}>
                  {searchResults.map((item, index) => (
                    <SearchDropdownItem
                      key={item.id}
                      item={item}
                      layout={cardLayoutFor(item)}
                      visibility={cardVisibility}
                      onAddToCart={onAddToCart}
                      disabled={addDisabled(item)}
                      highlighted={highlightIndex === index}
                    />
                  ))}
                </Stack>
              </SearchDropdownScroll>
              {searchTotalItems > 0 ? (
                <Box className={dropdownFooterStyle}>
                  <Inline justify="between" align="center" width="full" gap="sm">
                    <Text variant="caption" color="secondary">
                      Showing {searchResults.length} of {searchTotalItems}
                    </Text>
                    {hasMoreResults ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isLoadingMore}
                        onClick={onLoadMore}
                      >
                        {isLoadingMore ? 'Loading…' : 'Load more'}
                      </Button>
                    ) : null}
                  </Inline>
                </Box>
              ) : null}
            </>
          )}
        </SearchDropdown>
      ) : null}
    </Box>
  );
}

function CustomerSectionBlock({
  idPrefix,
  customerSectionOpen,
  setCustomerSectionOpen,
  selectedCustomer,
  summaryLabel,
  walkInName,
  onWalkInNameChange,
  onSelectCustomer,
  onClearCustomer,
  disabled,
  balanceTag,
}: {
  idPrefix: string;
  customerSectionOpen: boolean;
  setCustomerSectionOpen: (open: boolean | ((o: boolean) => boolean)) => void;
  selectedCustomer: CustomerResponse | null;
  summaryLabel: string;
  walkInName: string;
  onWalkInNameChange: (value: string) => void;
  onSelectCustomer: (customer: CustomerResponse) => void;
  onClearCustomer: () => void;
  disabled?: boolean;
  /** The picked customer's open balance: on their card, or under the header while it is closed. */
  balanceTag?: ReactNode;
}) {
  return (
    <Box
      className={cn(customerBlockStyle, idPrefix === 'cafe' && customerBlockCafeStyle)}
      data-scan-sell-customer=""
      data-guide={SCAN_SELL_MARKS.customer}
    >
      <Button
        type="button"
        variant="ghost"
        className={customerToggleStyle}
        onClick={() => setCustomerSectionOpen((o) => !o)}
        aria-expanded={customerSectionOpen}
      >
        <Inline gap="sm" align="center" width="full">
          <Text weight="semibold">Customer</Text>
          {summaryLabel ? (
            <Text className={customerToggleValueStyle}>{summaryLabel}</Text>
          ) : (
            <Text color="secondary" className={surfaceChrome.flexMin0}>
              {GUEST_CUSTOMER_LABEL}
            </Text>
          )}
          <Text className={customerToggleIconStyle}>{customerSectionOpen ? '▼' : '▶'}</Text>
        </Inline>
      </Button>
      {customerSectionOpen ? (
        <Stack gap="md" className={customerFormStyle}>
          <CustomerSearchPanel
            idPrefix={idPrefix}
            selected={selectedCustomer}
            onSelect={onSelectCustomer}
            onClear={onClearCustomer}
            disabled={disabled}
            walkInName={walkInName}
            onWalkInNameChange={onWalkInNameChange}
            selectedAside={balanceTag}
          />
        </Stack>
      ) : (
        balanceTag
      )}
    </Box>
  );
}

const NO_CUSTOMER: BillCustomer = {
  customerId: '',
  customerName: '',
  customerPhone: '',
  customerEmail: '',
  customerAddress: '',
  customerGstin: '',
  customerDlNo: '',
  customerPan: '',
  customerPartyType: 'CONSUMER',
};
const BILL_CLOSED = 'This bill was closed. Open the table again.';
const PAYMENT_STARTED = 'Payment has started on this bill. Open the table again.';

function errorText(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Could not save. Try again.';
}

export function ScanSellPage({ forceEstimateMode = false }: { forceEstimateMode?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const estimate = forceEstimateMode || searchParams.get('mode') === 'estimate';
  const table = estimate ? null : readTableContext(searchParams);
  // Every visit to a table is a fresh screen, so no bill is ever carried to another table's address.
  // Writing the new bill's id into the address keeps the visit (`sellVisit`), so it stays this one.
  const visit = (location.state as { sellVisit?: string } | null)?.sellVisit ?? location.key;
  // As a page, the table and its bill ride in this page's own address.
  const host: TableSellHost | null = table
    ? {
        panel: false,
        purchaseId: searchParams.get('purchaseId')?.trim() || null,
        onBillOpened: (purchaseId) =>
          navigate(tablePageHref(location.pathname, table, purchaseId), {
            replace: true,
            preventScrollReset: true,
            state: { sellVisit: visit },
          }),
        onLeave: () => navigate(DINE_IN_PATH),
        onNewBill: () => navigate(tablePageHref(location.pathname, table)),
      }
    : null;
  return (
    <SellScreen
      key={table ? visit : 'sell'}
      forceEstimateMode={forceEstimateMode}
      table={table}
      visit={visit}
      host={host}
    />
  );
}

export interface TableSellScreenProps extends Omit<TableSellHost, 'panel'> {
  table: TableContext;
  /** One opening of the table; a new value gives a fresh screen (another table, a new bill). */
  visit: string;
}

/**
 * Sell for a cafe table as a screen inside another page: the order panel over the Dine In board
 * (cafe-dine-in-ux E1). The same screen as Sell on a table; where that one moves between
 * addresses, this one tells its host.
 */
export function TableSellScreen({ table, visit, ...host }: TableSellScreenProps) {
  return (
    <SellScreen
      key={visit}
      forceEstimateMode={false}
      table={table}
      visit={visit}
      host={{ ...host, panel: true }}
    />
  );
}

interface SellScreenProps {
  forceEstimateMode: boolean;
  /** The cafe table this screen sells for; null on ordinary Sell and on estimates. */
  table: TableContext | null;
  visit: string;
  /** Set with `table`: where the screen lives. */
  host: TableSellHost | null;
}

function SellScreen({ forceEstimateMode, table, visit, host }: SellScreenProps) {
  /** The order panel over the Dine In board (cafe-dine-in-ux Part E); false on every page. */
  const inPanel = host?.panel === true;
  // Read when a save or an action ends, which may be renders after it was started.
  const hostRef = useRef(host);
  hostRef.current = host;
  const fetchShopSchema = useVerticalSchemaStore((s) => s.fetchShopSchema);
  const activeShopId = useAuthStore((s) => s.user?.shopId ?? null);
  const productSearchAccess = useShopAccessStore((s) =>
    activeShopId ? s.byShopId[activeShopId]?.productSearch : undefined,
  );
  const fetchCapabilities = useShopCapabilitiesStore((s) => s.fetchCapabilities);
  /** Rate rules on (`features.rateRules`): MRP / PTR / Cost picks send their system name. */
  const rateRulesOn = useShopCapabilitiesStore((s) =>
    activeShopId ? s.byShopId[activeShopId]?.features?.rateRules === true : false,
  );
  useEffect(() => {
    void fetchCapabilities();
  }, [fetchCapabilities]);
  const [cartBusinessType, setCartBusinessType] = useState(table ? 'cafe' : 'medical');
  const isCafeSell = cartBusinessType === 'cafe';
  // The panel starts from the menu the board read ahead (E7) and brings it up to date behind.
  const [sellCatalog, setSellCatalog] = useState<SellCatalog | null>(() =>
    inPanel ? keptSellCatalog(activeShopId ?? '__me__') : null,
  );
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const catalogLoadedForShopRef = useRef<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isEstimateMode =
    forceEstimateMode ||
    isLegacyEstimateWorkspacePath(location.pathname) ||
    searchParams.get('mode') === 'estimate' ||
    (isEstimateListPath(location.pathname) && isEstimateWorkspaceSearch(searchParams));
  const estimatePurchaseIdParam = searchParams.get('purchaseId');
  const scanSellCustomerPrefillRef = useRef<CustomerResponse | null>(null);
  const scanSellCustomerPrefillConsumedRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<InventoryItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [searchPage, setSearchPage] = useState(0);
  const [searchPageSize, setSearchPageSize] = useState(SCAN_SELL_SEARCH_PAGE_SIZE);
  const [searchTotalPages, setSearchTotalPages] = useState(0);
  const [searchTotalItems, setSearchTotalItems] = useState(0);
  // Company chips over the dropdown (R7): counts from the last text search, the chosen company.
  const [searchCompanies, setSearchCompanies] = useState<FacetValue[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const lastSearchedQuery = useRef<string>('');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartData, setCartData] = useState<CartResponse | null>(null);
  /** Built once per cart response so each line looks its margin up instead of scanning the cart. */
  const cartLineMarginById = useMemo(() => buildCartLineMarginIndex(cartData), [cartData]);
  const cartLineTaxById = useMemo(() => buildCartLineTaxIndex(cartData), [cartData]);
  const showLineTax = cartLineTaxById.size > 0;
  const [quotations, setQuotations] = useState<QuotationSummary[]>([]);
  const { excludeTableBills, listOpenBills } = useNormalSellBills();
  const [activePurchaseId, setActivePurchaseId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  // A panel on a table without a bill has nothing to read: it opens ready, with no loading flash.
  const [isLoadingCart, setIsLoadingCart] = useState(!(inPanel && !host?.purchaseId));
  const [isSavingCart, setIsUpdatingCart] = useState(false);
  /** Table bills only: why nothing more can be written to this bill. */
  const [billClosed, setBillClosed] = useState<string | null>(null);
  const isUpdatingCart = isSavingCart || billClosed !== null;
  const [printEstimateOpen, setPrintEstimateOpen] = useState(false);
  const [isConvertingEstimate, setIsConvertingEstimate] = useState(false);
  const [isLockingEstimate, setIsLockingEstimate] = useState(false);
  const cartLoadedRef = useRef(false);
  const isUpdatingRef = useRef(false);
  const syncVersionRef = useRef(0);
  const suppressCustomerSyncRef = useRef(false);
  const customerSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingCustomerRef = useRef(false);
  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPartyType, setCustomerPartyType] = useState<CustomerPartyType>('CONSUMER');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerResponse | null>(null);
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerDlNo, setCustomerDlNo] = useState('');
  const [customerPan, setCustomerPan] = useState('');
  // Table bills only. A queued save runs after later renders, so it reads the bill, the customer
  // and the lines from these and never from the render that queued it.
  const [saveQueue] = useState(createSaveQueue);
  const tableBillIdRef = useRef<string | null>(null);
  const tableCartRef = useRef<CartResponse | null>(null);
  const billClosedRef = useRef<string | null>(null);
  const saveErrorRef = useRef<string | null>(null);
  const savedCustomerRef = useRef<BillCustomer>(NO_CUSTOMER);
  const customerRef = useRef<BillCustomer>(NO_CUSTOMER);
  customerRef.current = {
    customerId,
    customerName,
    customerPhone,
    customerEmail,
    customerAddress,
    customerGstin,
    customerDlNo,
    customerPan,
    customerPartyType,
  };
  const cartItemsRef = useRef<CartItem[]>([]);
  cartItemsRef.current = cartItems;
  const holdsRef = useRef(0);
  const tableActionRef = useRef(false);
  const [tableActionRunning, setTableActionRunning] = useState(false);
  const mountedRef = useRef(false);
  const saveOnLeaveRef = useRef<() => void>(() => undefined);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  // Sell on a table (cafe-dine-in-ux C1): the cafe's sell action does the sending and the paying
  // for the one main button, and draws its Take away tick beside it.
  const sellControlsRef = useRef<SellActionControls | null>(null);
  /** Cafe counter: the quick pay sheet takes Process Payment instead of the checkout page. */
  const counterPayRef = useRef<SellActionCounter['controls']['current']>(null);
  const [sellOptionsHost, setSellOptionsHost] = useState<HTMLElement | null>(null);
  const [kitchenBusy, setKitchenBusy] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  // Keyboard on the result list: the row ArrowUp/Down is on; Enter in the scan box adds it.
  const [highlightIndex, setHighlightIndex] = useState(0);
  // The line the quantity / price keys edit: the one added or edited last (spec D3).
  const [activeLineId, setActiveLineId] = useState<string | null>(null);
  const scanInputRef = useRef<HTMLInputElement>(null);
  // A barcode scan adds straight from runSearch, which is defined before handleAddToCart.
  const directAddRef = useRef<(item: InventoryItem) => void>(() => undefined);

  /** The scanner types wherever the cursor is, so every action ends with the cursor here. */
  const focusScanBox = useCallback(() => {
    const el = scanInputRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);
  const [customerSectionOpen, setCustomerSectionOpen] = useState(false);
  /** Cafe, narrow screens only: which of the two panes is showing. */
  const [cafePane, setCafePane] = useState<'menu' | 'order'>(() =>
    host?.startOnOrder ? 'order' : 'menu',
  );
  /** Dine In's panel says dishes cannot go on this guest's bill yet (cafe-dine-in-ux H1). */
  const addsLocked = inPanel ? host?.addsLocked : undefined;
  // Which layout this shop sells in (medical or cafe) is known once the shop schema has answered;
  // until then no tour starts, so a cafe never gets the Scan & Sell tour for a moment.
  const [layoutKnown, setLayoutKnown] = useState(false);
  const paneBeforeTour = useRef<'menu' | 'order' | null>(null);
  const [additionalDiscountOverrides, setAdditionalDiscountOverrides] = useState<
    Record<string, number | null>
  >({});
  /**
   * Rate picked per line; only read when the cart response has no `appliedRateName` (an older
   * API), so the picker can still show a picked rule rate (the line carries its base price).
   */
  const [pickedRateNames, setPickedRateNames] = useState<Record<string, string>>({});
  // Whenever the cart lines change (merge, remove, qty 0, quotation switch, checkout), drop picks
  // for lines that are gone so a later add of the same lot starts from price matching again.
  useEffect(() => {
    setPickedRateNames((prev) =>
      prunePickedRateNames(
        prev,
        cartItems.map((item) => item.inventoryItem.id),
      ),
    );
  }, [cartItems]);
  /** The rate each cart line is billed at, as the cart stored it (`appliedRateName`). */
  const appliedRateNames = useMemo(() => appliedRateNamesByLine(cartData?.items), [cartData]);
  const [detailModalItem, setDetailModalItem] = useState<CartItem | null>(null);
  const [detailModalFullItem, setDetailModalFullItem] = useState<InventoryItem | null>(null);
  const [detailModalFullItemLoading, setDetailModalFullItemLoading] = useState(false);
  const [detailModalFullItemError, setDetailModalFullItemError] = useState<string | null>(null);
  const entryCards = useEntryLayout() === 'cards';
  const [savedCartViewMode, setCartViewMode] = useState<'list' | 'grid'>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('scan-sell-view-mode');
      if (stored === 'list' || stored === 'grid') return stored;
    }
    return 'list';
  });
  // Cards show the list view without touching the saved choice.
  const cartViewMode = scanSellEntryView(entryCards ? 'cards' : 'grid', savedCartViewMode);
  /** When true, purchase scheme / purchase add. discount read-only rows are hidden in cart (sale inputs stay). */
  const [hidePurchaseDetailsInSell, setHidePurchaseDetailsInSell] = useState(() => {
    // Hidden unless the operator has explicitly turned them on. Purchase cost and
    // margin are the shop's own figures and are read over the counter by whoever is
    // standing there, so the safe default is off, and only an explicit '0' shows them.
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('scan-sell-hide-purchase-details') !== '0';
  });
  // Scan & Sell result rows draw from the shop's configured layout; the hide-purchase preference
  // becomes a visibility policy over SHOP_INTERNAL fields (cost, purchase discount / scheme).
  const { layoutFor: scanSellCardLayoutFor } = useSurfaceCardLayout(CARD_SURFACE_IDS.scanSell);
  const scanSellCardVisibility = useMemo(
    () => (hidePurchaseDetailsInSell ? hideSensitivePolicy() : allowAll),
    [hidePurchaseDetailsInSell],
  );
  const [pricingCache, setPricingCache] = useState<Record<string, PricingResponse>>({});
  const [pricingLoading, setPricingLoading] = useState<Record<string, boolean>>({});
  const { error: notifyError, success: notifySuccess, info: notifyInfo } = useNotify;

  useEffect(() => {
    if (!activeShopId) {
      return;
    }
    void fetchShopSchema('regular')
      .then((schema) => {
        if (schema?.verticalId && schema.shopId === activeShopId) {
          setCartBusinessType(schema.verticalId);
        }
      })
      .finally(() => setLayoutKnown(true));
  }, [activeShopId, fetchShopSchema]);

  useEffect(() => {
    if (!isCafeSell) {
      setSellCatalog(null);
      catalogLoadedForShopRef.current = null;
      return;
    }
    const shopKey = activeShopId ?? '__me__';
    if (catalogLoadedForShopRef.current === shopKey) {
      return;
    }
    catalogLoadedForShopRef.current = shopKey;
    let cancelled = false;
    setIsLoadingCatalog(true);
    sellCatalogApi
      .get()
      .then((catalog) => {
        if (inPanel) keepSellCatalog(shopKey, catalog);
        if (!cancelled) setSellCatalog(catalog);
      })
      .catch((err) => {
        if (cancelled) return;
        catalogLoadedForShopRef.current = null;
        notifyError(err instanceof Error ? err.message : 'Failed to load menu');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCatalog(false);
      });
    return () => {
      cancelled = true;
      // The next run must load it: this answer is ignored.
      catalogLoadedForShopRef.current = null;
    };
  }, [isCafeSell, activeShopId, inPanel]);

  const refreshSellCatalog = useCallback(() => {
    if (!isCafeSell) return;
    void sellCatalogApi
      .get()
      .then((catalog) => {
        if (inPanel) keepSellCatalog(activeShopId ?? '__me__', catalog);
        setSellCatalog(catalog);
      })
      .catch(() => {
        /* keep last catalog on refresh failure */
      });
  }, [isCafeSell, inPanel, activeShopId]);

  useEffect(() => {
    if (!detailModalItem) {
      setDetailModalFullItem(null);
      setDetailModalFullItemLoading(false);
      setDetailModalFullItemError(null);
      return;
    }

    let cancelled = false;
    setDetailModalFullItemLoading(true);
    setDetailModalFullItemError(null);
    inventoryApi
      .getById(
        resolveInventoryDocumentId(detailModalItem.inventoryItem) ??
          detailModalItem.inventoryItem.id,
      )
      .then((inv) => {
        if (cancelled) return;
        setDetailModalFullItem(inv);
      })
      .catch((err) => {
        if (cancelled) return;
        setDetailModalFullItem(null);
        setDetailModalFullItemError(
          err instanceof Error ? err.message : 'Failed to load product details',
        );
      })
      .finally(() => {
        if (cancelled) return;
        setDetailModalFullItemLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [detailModalItem]);

  const [inventoryToPricingId, setInventoryToPricingId] = useState<Record<string, string>>({});

  const loadPricingOnDropdownClick = useCallback(
    async (pricingId: string | undefined, inventoryId: string) => {
      let idToFetch = pricingId ?? inventoryToPricingId[inventoryId];
      const loadingKey = idToFetch ?? `inv:${inventoryId}`;

      if (!idToFetch) {
        if (pricingLoading[loadingKey]) return;
        setPricingLoading((prev) => ({ ...prev, [loadingKey]: true }));
        try {
          const inv = await inventoryApi.getById(inventoryId);
          const resolvedId = inv.pricingId ?? undefined;
          if (!resolvedId) return;
          idToFetch = resolvedId;
          setInventoryToPricingId((prev) => ({
            ...prev,
            [inventoryId]: resolvedId,
          }));
        } catch (err) {
          notifyError(err instanceof Error ? err.message : 'Failed to load inventory');
          return;
        } finally {
          setPricingLoading((prev) => ({ ...prev, [loadingKey]: false }));
        }
      }
      if (!idToFetch) return;
      if (pricingCache[idToFetch] || pricingLoading[idToFetch]) return;

      const finalPricingId = idToFetch;
      setPricingLoading((prev) => ({ ...prev, [finalPricingId]: true }));
      try {
        const pricing = await pricingClient.getById(finalPricingId);
        setPricingCache((prev) => ({ ...prev, [finalPricingId]: pricing }));
      } catch (err) {
        notifyError(err instanceof Error ? err.message : 'Failed to load pricing');
      } finally {
        setPricingLoading((prev) => ({ ...prev, [finalPricingId]: false }));
      }
    },
    [pricingCache, pricingLoading, inventoryToPricingId, notifyError],
  );

  // Preload rates when cart items are displayed (before dropdown interaction).
  // Only re-run when cart item IDs change to avoid flicker from effect re-running on load completion.
  const loadPricingRef = useRef(loadPricingOnDropdownClick);
  loadPricingRef.current = loadPricingOnDropdownClick;
  const cartItemIds = cartItems.map((c) => c.inventoryItem.id).join(',');
  useEffect(() => {
    if (!cartItems.length) return;
    cartItems.forEach((item) => {
      const invId = item.inventoryItem.id;
      const pricingId = item.inventoryItem.pricingId ?? inventoryToPricingId[invId];
      loadPricingRef.current(pricingId ?? undefined, invId);
    });
  }, [cartItemIds, cartItems, inventoryToPricingId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isScanSellHidePurchaseKey(e)) return;
      if (shouldSkipScanSellHidePurchaseKey(document.activeElement)) return;
      e.preventDefault();
      setHidePurchaseDetailsInSell((v) => {
        const next = !v;
        localStorage.setItem('scan-sell-hide-purchase-details', next ? '1' : '0');
        return next;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    scanSellCustomerPrefillConsumedRef.current = false;
  }, [location.key]);

  useLayoutEffect(() => {
    const state = location.state as
      | { prefillCustomer?: CustomerResponse; pickSellDestination?: boolean }
      | null
      | undefined;
    const raw = state?.prefillCustomer;
    if (!raw?.customerId) return;
    if (state?.pickSellDestination) return;
    scanSellCustomerPrefillRef.current = raw;
    // Keep the query string: the destination picker hands the chosen quotation
    // over as `?purchaseId=`, and dropping it here loses which document to open.
    navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
  }, [location.state, location.pathname, location.search, navigate]);

  const normalizeBillingMode = useCallback(
    (mode?: BillingMode | null): BillingMode => (mode === 'BASIC' ? 'BASIC' : 'REGULAR'),
    [],
  );

  const toNumber = useCallback((value: unknown, fallback: number) => {
    const num = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(num) ? num : fallback;
  }, []);

  const getAvailableUnitsFromInventory = (item: InventoryItem): AvailableUnit[] => {
    const fromApi = item.availableUnits ?? [];
    if (Array.isArray(fromApi) && fromApi.length > 0) {
      return fromApi;
    }
    const units: AvailableUnit[] = [];
    if (item.baseUnit) {
      units.push({ unit: item.baseUnit, baseUnit: true });
    }
    if (item.unitConversions?.unit) {
      units.push({ unit: item.unitConversions.unit, baseUnit: false });
    }
    return units;
  };

  const getUnitFactorForUnit = (
    item: InventoryItem,
    unit: string | null | undefined,
    fallback = 1,
  ) => {
    if (!unit) return fallback;
    if (item.baseUnit && unit === item.baseUnit) return 1;
    if (item.unitConversions?.unit && unit === item.unitConversions.unit) {
      return Math.max(1, toNumber(item.unitConversions.factor, fallback));
    }
    return fallback;
  };

  /** First add defaults to sale/pack unit when a pack conversion exists (e.g. 1 PAC, not 1 TBS). */
  const getDefaultUnit = (item: InventoryItem): string => {
    const availableUnits = getAvailableUnitsFromInventory(item);
    const base = resolveInventoryBaseUnit(item, availableUnits);
    const packUnit =
      item.unitConversions?.unit?.trim() ??
      item.packUnitUqc?.trim() ??
      availableUnits.find((u) => !u.baseUnit)?.unit?.trim() ??
      null;
    const packFactor = item.unitConversions?.factor ?? item.unitsPerPack ?? null;

    if (item.sellUnitRule === 'PACK_ONLY') {
      if (packUnit) return packUnit;
      if (item.packUnitUqc) return item.packUnitUqc;
      if (item.unitConversions?.unit) return item.unitConversions.unit;
    }

    if (
      packUnit &&
      packFactor != null &&
      packFactor > 1 &&
      packUnit.toUpperCase() !== base.toUpperCase()
    ) {
      return packUnit;
    }

    if (item.baseUnit?.trim()) return item.baseUnit.trim();
    const nonBase = availableUnits.find((u) => !u.baseUnit)?.unit;
    if (nonBase) return nonBase;
    return availableUnits[0]?.unit ?? item.uqc ?? 'UNT';
  };

  // Product search for dropdown (only on Enter or Search button)
  const runSearch = useCallback(
    async (
      query: string,
      pageNum = 0,
      pageSize = SCAN_SELL_SEARCH_PAGE_SIZE,
      append = false,
      company: string | null = selectedCompany,
      // Only the clerk's own Enter may add a scanned barcode straight to the cart; the refreshes
      // after a cart sync re-run the same text and must never add a second time.
      allowDirectAdd = false,
    ) => {
      if (!query.trim()) {
        setSearchResults([]);
        setSearchPage(0);
        setSearchTotalPages(0);
        setSearchTotalItems(0);
        setSearchCompanies([]);
        return;
      }
      setSearchPage(pageNum);
      if (pageSize !== searchPageSize) setSearchPageSize(pageSize);
      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsSearching(true);
      }
      setError(null);
      try {
        // Sold-out lots cannot be added to a bill, so the counter never sees them here. The company
        // counts ride along with the first page; "load more" reuses them (R7.1, R10.1).
        const response = await inventoryApi.searchAdvanced({
          text: query.trim(),
          textMode: 'pattern',
          filters: company ? [{ field: 'companyName', op: 'in', values: [company] }] : [],
          match: 'all',
          facets: append ? [] : ['companyName'],
          sort: null,
          page: pageNum,
          size: pageSize,
          includeZeroStock: false,
          surface: 'scan-sell',
        });
        const items: InventoryItem[] = response.data;
        setSearchTotalPages(response.page.totalPages);
        setSearchTotalItems(response.page.totalItems);
        setSearchPage(response.page.page);
        if (!append && response.facets.companyName) {
          setSearchCompanies(response.facets.companyName);
        }
        const sortedItems = sortInventoryByExpirySoonest(items);
        // A scanned barcode with one exact match goes straight into the cart: no list, no click.
        const direct =
          allowDirectAdd && !append
            ? pickDirectAddMatch(query, sortedItems, response.page.totalItems)
            : null;
        if (direct) {
          setShowSearchDropdown(false);
          setSearchResults([]);
          setSearchQuery('');
          lastSearchedQuery.current = '';
          directAddRef.current(direct);
          return;
        }
        setHighlightIndex(0);
        setSearchResults((prev) => {
          const combined = append ? [...prev, ...sortedItems] : sortedItems;
          const seen = new Set<string>();
          const unique = combined.filter((item) => {
            const id = item.id;
            if (!id || seen.has(id)) return false;
            seen.add(id);
            return true;
          });
          return append ? sortInventoryByExpirySoonest(unique) : unique;
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Search failed';
        notifyError(msg);
        if (!append) setSearchResults([]);
      } finally {
        if (append) {
          setIsLoadingMore(false);
        } else {
          setIsSearching(false);
        }
      }
    },
    [searchPageSize, notifyError, selectedCompany],
  );

  /** Picking a company re-runs the same text with that company; "All" drops it (R7.3). */
  const handleSelectCompany = useCallback(
    (company: string | null) => {
      setSelectedCompany(company);
      if (!searchQuery.trim()) return;
      setShowSearchDropdown(true);
      void runSearch(searchQuery, 0, SCAN_SELL_SEARCH_PAGE_SIZE, false, company);
    },
    [searchQuery, runSearch],
  );

  const handleSearchSubmit = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      // Enter on an unchanged text with the list open picks the highlighted row (R2.2).
      if (
        showSearchDropdown &&
        searchResults.length > 0 &&
        searchQuery.trim() === lastSearchedQuery.current &&
        highlightIndex >= 0 &&
        highlightIndex < searchResults.length
      ) {
        directAddRef.current(searchResults[highlightIndex]);
        return;
      }
      if (!searchQuery.trim()) {
        setSearchResults([]);
        setShowSearchDropdown(false);
        setSearchPage(0);
        setSearchTotalPages(0);
        setSearchTotalItems(0);
        return;
      }
      setShowSearchDropdown(true);
      // A new text starts from "All": a company chosen for the previous text is unrelated (R7.4).
      const changed = searchQuery.trim() !== lastSearchedQuery.current;
      lastSearchedQuery.current = searchQuery.trim();
      if (changed) setSelectedCompany(null);
      runSearch(
        searchQuery,
        0,
        SCAN_SELL_SEARCH_PAGE_SIZE,
        false,
        changed ? null : selectedCompany,
        true,
      );
    },
    [searchQuery, runSearch, selectedCompany, showSearchDropdown, searchResults, highlightIndex],
  );

  const moveHighlight = useCallback(
    (delta: number) => {
      setHighlightIndex((i) => {
        const n = searchResults.length;
        if (n === 0) return 0;
        return (((i + delta) % n) + n) % n;
      });
    },
    [searchResults.length],
  );

  const closeSearchList = useCallback(() => {
    setShowSearchDropdown(false);
    focusScanBox();
  }, [focusScanBox]);

  // A barcode from the paired phone takes the same path as a USB scanner's Enter: one exact
  // match goes straight into the bill, anything else opens the list (spec phone-scanner R3.1).
  const handlePhoneBarcode = useCallback(
    async (barcode: string) => {
      setSearchQuery(barcode);
      lastSearchedQuery.current = barcode.trim();
      setSelectedCompany(null);
      setShowSearchDropdown(true);
      await runSearch(barcode, 0, SCAN_SELL_SEARCH_PAGE_SIZE, false, null, true);
    },
    [runSearch],
  );
  const phoneScanner = usePhoneScannerLink(activeShopId, handlePhoneBarcode);
  const [phoneScannerOpen, setPhoneScannerOpen] = useState(false);
  const openPhoneScanner = useCallback(() => {
    setPhoneScannerOpen(true);
    if (phoneScanner.state === 'off' && !phoneScanner.busy) phoneScanner.start();
  }, [phoneScanner]);
  const closePhoneScanner = useCallback(() => {
    setPhoneScannerOpen(false);
    focusScanBox();
  }, [focusScanBox]);

  // Alt + 1…5 picks a company chip while the dropdown is open (R7.5).
  useEffect(() => {
    if (!showSearchDropdown) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const index = chipIndexForKey(e);
      if (index === null) return;
      const chips = visibleCompanyChips(searchCompanies);
      const chip = chips[index];
      if (!chip) return;
      e.preventDefault();
      handleSelectCompany(selectedCompany === chip.value ? null : chip.value);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSearchDropdown, searchCompanies, selectedCompany, handleSelectCompany]);

  const handleLoadMoreSearch = useCallback(() => {
    if (!searchQuery.trim() || isSearching || isLoadingMore) return;
    const nextPage = searchPage + 1;
    if (searchTotalPages > 0 && nextPage >= searchTotalPages) return;
    void runSearch(searchQuery, nextPage, SCAN_SELL_SEARCH_PAGE_SIZE, true);
  }, [searchQuery, isSearching, isLoadingMore, searchPage, searchTotalPages, runSearch]);

  const hasMoreSearchResults = searchTotalItems > 0 && searchResults.length < searchTotalItems;

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!showSearchDropdown) return;
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showSearchDropdown]);

  // Load cart on mount (sell quotations vs estimate workspace are different routes)
  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const lastLoadCartTimeRef = useRef(0);
  const lastSellModeRef = useRef<boolean | null>(null);
  /** Dedupes concurrent quotation bootstraps (Strict Mode / rapid remounts). */
  const quotationBootstrapRef = useRef<Promise<void> | null>(null);
  /** Dedupes concurrent estimate bootstraps (Strict Mode). */
  const estimateBootstrapRef = useRef<Promise<void> | null>(null);
  useEffect(() => {
    if (location.pathname.includes('/scan-sell') && searchParams.get('mode') === 'estimate') {
      const next = new URLSearchParams(searchParams);
      next.delete('mode');
      const purchaseId = next.get('purchaseId')?.trim();
      const fresh = next.get('fresh') === '1';
      navigate(estimateWorkspaceHref({ purchaseId: purchaseId || undefined, fresh }), {
        replace: true,
      });
      return;
    }
    const modeChanged =
      lastSellModeRef.current !== null && lastSellModeRef.current !== isEstimateMode;
    lastSellModeRef.current = isEstimateMode;
    const now = Date.now();
    if (!modeChanged && now - lastLoadCartTimeRef.current < 1500) return;
    lastLoadCartTimeRef.current = now;
    cartLoadedRef.current = true;
    void loadCart();
  }, [isEstimateMode, location.pathname]);

  // Auto-dismiss error message after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError(null);
      }, 5000); // 5 seconds

      return () => clearTimeout(timer);
    }
    return undefined;
  }, [error]);

  const loadCart = async (): Promise<void> => {
    if (isEstimateMode) {
      await initializeEstimateSession();
      return;
    }
    if (table) {
      await initializeTableBill(table);
      return;
    }
    await initializeQuotations();
  };

  const ensureDefaultQuotation = async (): Promise<string> => {
    const cart = await cartApi.createQuotation({
      businessType: cartBusinessType,
    });
    await refreshQuotationList();
    applyCartToState(cart, []);
    return cart.purchaseId;
  };

  const syncEstimateUrl = (purchaseId: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('mode');
        next.set('purchaseId', purchaseId);
        next.delete('fresh');
        return next;
      },
      { replace: true },
    );
  };

  const createEstimateDocument = async (): Promise<string> => {
    const cart = await estimatesApi.create({
      businessType: cartBusinessType,
    });
    applyCartToState(cart, []);
    syncEstimateUrl(cart.purchaseId);
    return cart.purchaseId;
  };

  /** Prefer an existing open estimate; create only when none exist (or fresh=1). */
  const ensureDefaultEstimate = async (): Promise<string> => {
    const list = await estimatesApi.list('OPEN', { size: 100 });
    const existing = list.estimates[0];
    if (existing) {
      await loadQuotation(existing.purchaseId);
      syncEstimateUrl(existing.purchaseId);
      return existing.purchaseId;
    }
    return createEstimateDocument();
  };

  const looksLikePhone = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return false;
    const digits = trimmed.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15 && /^[+]?[\d\s-]+$/.test(trimmed);
  };

  const resolveCustomerFieldsFromCart = (cart: CartResponse) => {
    let name = cart.customerName?.trim() ?? '';
    let phone = cart.customerPhone?.trim() ?? '';
    if (!phone && name && looksLikePhone(name) && !cart.customerId) {
      phone = name;
      name = '';
    }
    return {
      name,
      phone,
      email: cart.customerEmail?.trim() ?? '',
      address: cart.customerAddress?.trim() ?? '',
      customerId: cart.customerId ?? '',
      gstin: cart.customerGstin ?? '',
      dlNo: cart.customerDlNo ?? '',
      pan: cart.customerPan ?? '',
    };
  };

  const applySelectedCustomer = (customer: CustomerResponse | null) => {
    if (!customer) {
      setSelectedCustomer(null);
      setCustomerId('');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setCustomerAddress('');
      setCustomerGstin('');
      setCustomerDlNo('');
      setCustomerPan('');
      setCustomerPartyType('CONSUMER');
      return;
    }
    setSelectedCustomer(customer);
    setCustomerId(customer.customerId || '');
    setCustomerName(customer.name || '');
    setCustomerPhone(customer.phone || '');
    setCustomerEmail(customer.email || '');
    setCustomerAddress(customer.address || '');
    setCustomerGstin(customer.gstin || '');
    setCustomerDlNo(customer.dlNo || '');
    setCustomerPan(customer.pan || customer.panNo || '');
    setCustomerPartyType(customer.partyType ?? 'CONSUMER');
  };

  type TypedCustomer = Partial<
    Pick<BillCustomer, 'customerName' | 'customerPhone' | 'customerEmail' | 'customerAddress'>
  >;

  const customerFieldsFromCart = (cart: CartResponse, typed?: TypedCustomer) => {
    const resolved = resolveCustomerFieldsFromCart(cart);
    const nameRaw = resolved.name || typed?.customerName?.trim() || '';
    return {
      ...resolved,
      name: isDefaultGuestCustomerName(nameRaw) ? '' : nameRaw,
      phone: resolved.phone || typed?.customerPhone?.trim() || '',
      email: resolved.email || typed?.customerEmail?.trim() || '',
      address: resolved.address || typed?.customerAddress?.trim() || '',
    };
  };

  const applyCustomerFieldsFromCart = (cart: CartResponse, typed?: TypedCustomer) => {
    const resolved = customerFieldsFromCart(cart, typed);
    const { name, phone, email, address, gstin, pan } = resolved;
    const dl = resolved.dlNo;
    setCustomerName(name);
    setCustomerAddress(address);
    setCustomerPhone(phone);
    setCustomerId(resolved.customerId);
    setCustomerEmail(email);
    setCustomerGstin(gstin);
    setCustomerDlNo(dl);
    setCustomerPan(pan);
    if (resolved.customerId && (phone || email || gstin || dl || pan)) {
      setSelectedCustomer({
        customerId: resolved.customerId,
        name: name || 'Customer',
        phone: phone || '',
        email: email || null,
        address: address || null,
        gstin: gstin || null,
        dlNo: dl || null,
        pan: pan || null,
        partyType: customerPartyType,
        createdAt: '',
        updatedAt: '',
      });
    } else {
      setSelectedCustomer(null);
      if (!phone && !email && !gstin && !dl && !pan) {
        setCustomerPartyType('CONSUMER');
      }
    }
  };

  const normCustomerField = (value?: string | null) => (value ?? '').trim();

  const applyCartToState = (cart: CartResponse, previousItems: CartItem[] = []) => {
    setCartData(cart);
    setActivePurchaseId(cart.purchaseId);
    rememberOpenQuotationId(cart.purchaseId);
    applyCustomerFieldsFromCart(cart);
    setCartItems(mergeCartResponseToItems(cart, previousItems));
  };

  const refreshQuotationList = async (): Promise<QuotationSummary[]> => {
    const list = await listOpenBills();
    setQuotations(list);
    return list;
  };

  const syncCustomerToQuotation = async (overrides?: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    customerAddress?: string;
    customerGstin?: string;
    customerDlNo?: string;
    customerPan?: string;
    customerPartyType?: CustomerPartyType;
  }): Promise<void> => {
    if (table) {
      customerRef.current = { ...customerRef.current, ...overrides };
      await saveTableCustomer(table);
      return;
    }
    if (
      suppressCustomerSyncRef.current ||
      isLoadingCart ||
      !activePurchaseId ||
      isUpdatingRef.current ||
      isSavingCustomerRef.current
    ) {
      return;
    }

    const id = overrides?.customerId ?? customerId;
    const name = overrides?.customerName ?? customerName;
    const phone = overrides?.customerPhone ?? customerPhone;
    const email = overrides?.customerEmail ?? customerEmail;
    const address = overrides?.customerAddress ?? customerAddress;
    const gstin = overrides?.customerGstin ?? customerGstin;
    const dlNo = overrides?.customerDlNo ?? customerDlNo;
    const pan = overrides?.customerPan ?? customerPan;
    const partyType = overrides?.customerPartyType ?? customerPartyType;

    const dirty =
      normCustomerField(id) !== normCustomerField(cartData?.customerId) ||
      normCustomerField(name) !== normCustomerField(cartData?.customerName) ||
      normCustomerField(phone) !== normCustomerField(cartData?.customerPhone) ||
      normCustomerField(email) !== normCustomerField(cartData?.customerEmail) ||
      normCustomerField(address) !== normCustomerField(cartData?.customerAddress) ||
      normCustomerField(gstin) !== normCustomerField(cartData?.customerGstin) ||
      normCustomerField(dlNo) !== normCustomerField(cartData?.customerDlNo) ||
      normCustomerField(pan) !== normCustomerField(cartData?.customerPan);
    if (!dirty) {
      return;
    }

    const hasCustomerInput =
      normCustomerField(id).length > 0 ||
      normCustomerField(name).length > 0 ||
      normCustomerField(phone).length > 0 ||
      normCustomerField(email).length > 0 ||
      normCustomerField(address).length > 0 ||
      normCustomerField(gstin).length > 0 ||
      normCustomerField(dlNo).length > 0 ||
      normCustomerField(pan).length > 0;
    if (!hasCustomerInput && !cartData?.customerId && !normCustomerField(cartData?.customerName)) {
      return;
    }

    isSavingCustomerRef.current = true;
    try {
      const updatedCart = await cartApi.add({
        businessType: cartBusinessType,
        purchaseId: activePurchaseId,
        items: [],
        ...(id.trim() && { customerId: id.trim() }),
        ...(name.trim() && { customerName: name.trim() }),
        ...(address.trim() && { customerAddress: address.trim() }),
        ...(phone.trim() && { customerPhone: phone.trim() }),
        ...(email.trim() && { customerEmail: email.trim() }),
        ...(gstin.trim() && { customerGstin: gstin.trim() }),
        ...(dlNo.trim() && { customerDlNo: dlNo.trim() }),
        ...(pan.trim() && { customerPan: pan.trim() }),
        ...(partyType && { customerPartyType: partyType }),
      });
      suppressCustomerSyncRef.current = true;
      setCartData(updatedCart);
      applyCustomerFieldsFromCart(updatedCart, {
        customerName: name,
        customerPhone: phone,
        customerEmail: email,
        customerAddress: address,
      });
      await refreshQuotationList();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to save customer details');
    } finally {
      isSavingCustomerRef.current = false;
      suppressCustomerSyncRef.current = false;
    }
  };

  const handleSelectCustomer = (customer: CustomerResponse) => {
    applySelectedCustomer(customer);
    setCustomerSectionOpen(true);
    void syncCustomerToQuotation({
      customerId: customer.customerId,
      customerName: customer.name || '',
      customerPhone: customer.phone || '',
      customerEmail: customer.email || '',
      customerAddress: customer.address || '',
      customerGstin: customer.gstin || '',
      customerDlNo: customer.dlNo || '',
      customerPan: customer.pan || customer.panNo || '',
      customerPartyType: customer.partyType ?? 'CONSUMER',
    });
  };

  const handleClearCustomer = () => {
    applySelectedCustomer(null);
    void syncCustomerToQuotation({
      customerId: '',
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      customerAddress: '',
      customerGstin: '',
      customerDlNo: '',
      customerPan: '',
      customerPartyType: 'CONSUMER',
    });
  };

  const loadQuotation = async (purchaseId: string): Promise<void> => {
    suppressCustomerSyncRef.current = true;
    try {
      const cart = await cartApi.get(purchaseId);
      if (cart.documentType === 'ESTIMATE') {
        if (cart.estimateState === 'DISCARDED') {
          throw new Error('Estimate was discarded');
        }
        applyCartToState(cart, []);
        return;
      }
      if (cart.status === 'PENDING') {
        scanSellCustomerPrefillRef.current = null;
        navigate(`/dashboard/checkout?purchaseId=${encodeURIComponent(purchaseId)}`, {
          state: { purchaseId },
        });
        return;
      }
      if (cart.status !== 'CREATED') {
        throw new Error('Quotation is no longer open');
      }
      applyCartToState(cart, []);
    } finally {
      suppressCustomerSyncRef.current = false;
    }
  };

  const initializeEstimateSession = async (): Promise<void> => {
    if (isUpdatingRef.current) {
      return;
    }
    if (estimateBootstrapRef.current) {
      await estimateBootstrapRef.current;
      return;
    }

    const forceFresh = searchParams.get('fresh') === '1';
    const bootstrap = (async () => {
      setIsLoadingCart(true);
      setError(null);
      setQuotations([]);
      try {
        const targetId = estimatePurchaseIdParam?.trim() || activePurchaseId;
        if (targetId && !forceFresh) {
          await loadQuotation(targetId);
          syncEstimateUrl(targetId);
          return;
        }
        if (forceFresh) {
          await createEstimateDocument();
          return;
        }
        await ensureDefaultEstimate();
      } catch (err) {
        console.log('No estimate or error loading:', err);
        try {
          await ensureDefaultEstimate();
        } catch (createErr) {
          console.log('Failed to open estimate session:', createErr);
          setActivePurchaseId(null);
          setCartData(null);
          setCartItems([]);
        }
      } finally {
        setIsLoadingCart(false);
      }
    })();

    estimateBootstrapRef.current = bootstrap;
    try {
      await bootstrap;
    } finally {
      if (estimateBootstrapRef.current === bootstrap) {
        estimateBootstrapRef.current = null;
      }
    }
  };

  const initializeQuotations = async (): Promise<void> => {
    if (isUpdatingRef.current) {
      return;
    }
    if (quotationBootstrapRef.current) {
      await quotationBootstrapRef.current;
      return;
    }

    const bootstrap = (async () => {
      setIsLoadingCart(true);
      setError(null);
      let openList: QuotationSummary[] = [];
      try {
        // In-progress checkout (PENDING) is not in the open-quotation list.
        // Resume it instead of creating a new empty cart.
        const preferredId =
          estimatePurchaseIdParam?.trim() || activePurchaseId || readOpenQuotationId() || undefined;
        if (preferredId) {
          try {
            const preferred = await cartApi.get(preferredId);
            if (preferred.status === 'PENDING') {
              navigate(
                `/dashboard/checkout?purchaseId=${encodeURIComponent(preferred.purchaseId)}`,
                {
                  replace: true,
                  state: { purchaseId: preferred.purchaseId },
                },
              );
              return;
            }
          } catch {
            // Fall through to active-cart / open quotations.
          }
        }

        const activeCart = await cartApi
          .get(undefined, { excludeTableBills: await excludeTableBills() })
          .catch(() => null);
        if (activeCart?.status === 'PENDING' && activeCart.purchaseId) {
          navigate(`/dashboard/checkout?purchaseId=${encodeURIComponent(activeCart.purchaseId)}`, {
            replace: true,
            state: { purchaseId: activeCart.purchaseId },
          });
          return;
        }

        const list = await refreshQuotationList();
        openList = list;
        if (list.length > 0) {
          const targetId =
            preferredId && list.some((q) => q.purchaseId === preferredId)
              ? preferredId
              : list[0].purchaseId;
          await loadQuotation(targetId);
          return;
        }
        await ensureDefaultQuotation();
      } catch (err) {
        console.log('No quotations or error loading:', err);
        try {
          if (openList.length > 0) {
            await loadQuotation(openList[0].purchaseId);
          } else {
            await ensureDefaultQuotation();
          }
        } catch (createErr) {
          console.log('Failed to create default quotation:', createErr);
          setActivePurchaseId(null);
          setCartData(null);
          setCartItems([]);
        }
      } finally {
        setIsLoadingCart(false);
      }
    })();

    quotationBootstrapRef.current = bootstrap;
    try {
      await bootstrap;
    } finally {
      if (quotationBootstrapRef.current === bootstrap) {
        quotationBootstrapRef.current = null;
      }
    }
  };

  // ---- Sell for a cafe table: every write goes through `saveQueue`, one at a time, onto the bill
  // this screen opened. What the API answers is what is shown; nothing is guessed ahead of it.

  /** Marks the screen as saving until the returned function is called. */
  const holdCart = () => {
    holdsRef.current += 1;
    setIsUpdatingCart(true);
    return () => {
      holdsRef.current -= 1;
      if (holdsRef.current === 0) setIsUpdatingCart(false);
    };
  };

  /** No more writes: a bill that is settled, being paid or unreadable must not be guessed at. */
  const closeTableBill = (reason: string) => {
    billClosedRef.current = reason;
    setBillClosed(reason);
  };

  const billCustomer = (cart: CartResponse, before: BillCustomer): BillCustomer => {
    // The cart leaves the email out, so keep the one we know while the customer is the same.
    const known = cart.customerId && cart.customerId === before.customerId ? before : NO_CUSTOMER;
    const fields = customerFieldsFromCart(cart, { customerEmail: known.customerEmail });
    return {
      customerId: fields.customerId,
      customerName: fields.name,
      customerPhone: fields.phone,
      customerEmail: fields.email,
      customerAddress: fields.address,
      customerGstin: fields.gstin,
      customerDlNo: fields.dlNo,
      customerPan: fields.pan,
      customerPartyType: customerRef.current.customerPartyType,
    };
  };

  /**
   * Shows the bill as the API answered it. `before` is the customer on screen that this answer
   * accounts for; one changed since then is not saved yet and stays.
   */
  const applyTableCart = (cart: CartResponse, before: BillCustomer, items: CartItem[] = []) => {
    const saved = billCustomer(cart, before);
    const keepTyped = !sameCustomer(customerRef.current, before);
    savedCustomerRef.current = saved;
    tableCartRef.current = cart;
    if (!keepTyped) {
      customerRef.current = saved;
      applyCustomerFieldsFromCart(cart, { customerEmail: saved.customerEmail });
    }
    setCartData(cart);
    setActivePurchaseId(cart.purchaseId);
    setCartItems(mergeCartResponseToItems(cart, [...items, ...cartItemsRef.current]));
  };

  /** Runs one write; when it fails, shows the bill as it really is before passing the error on. */
  const saveTableBill = <T,>(work: () => Promise<T>): Promise<T> =>
    saveQueue.run(async () => {
      if (billClosedRef.current) throw new Error(billClosedRef.current);
      try {
        return await work();
      } catch (err) {
        await reloadTableBill();
        const reason = billClosedRef.current ? new Error(billClosedRef.current) : err;
        saveErrorRef.current = errorText(reason);
        throw reason;
      }
    });

  const reloadTableBill = async () => {
    const purchaseId = tableBillIdRef.current;
    if (!purchaseId || billClosedRef.current) return;
    try {
      const cart = await cartApi.get(purchaseId);
      if (cart.status === 'CREATED') applyTableCart(cart, savedCustomerRef.current);
      else closeTableBill(PAYMENT_STARTED);
    } catch (err) {
      if (isBillClosedError(err)) closeTableBill(BILL_CLOSED);
    }
  };

  // Read when a late reply arrives, to see whether the cashier is still on that bill.
  const shownBillRef = useRef<string | null>(null);
  shownBillRef.current = activePurchaseId ?? cartData?.purchaseId ?? null;

  /** A sent round drops cancelled lines and marks the rest, so the bill on screen is stale. */
  const handleKitchenSent = () => {
    if (table) {
      void saveQueue.run(reloadTableBill);
      return;
    }
    const purchaseId = shownBillRef.current;
    if (!purchaseId) return;
    void cartApi.get(purchaseId).then(
      (cart) => {
        if (shownBillRef.current !== cart.purchaseId) return;
        setCartData(cart);
        setCartItems((items) => mergeCartResponseToItems(cart, items));
      },
      () => undefined,
    );
  };

  const notifyTableError = (forTable: TableContext, err: unknown) => {
    // The alert on screen already says it; after leaving, the message has to name the table.
    if (!mountedRef.current) notifyError(`${forTable.tableName}: ${errorText(err)}`);
    else if (!billClosedRef.current) notifyError(errorText(err));
  };

  /** Opens the table's bill for its first item. The API may answer with one the table already has. */
  const openTableBill = async (forTable: TableContext): Promise<string> => {
    const typed = customerRef.current;
    const cart = await cartApi.createQuotation({
      businessType: 'cafe',
      cafeTableId: forTable.tableId,
      ...(hasCustomerDetails(typed) && customerRequest(typed)),
    });
    const purchaseId = cart.purchaseId;
    tableBillIdRef.current = purchaseId;
    if (mountedRef.current) hostRef.current?.onBillOpened(purchaseId);
    // A bill with a customer keeps its own; one without gets the typed customer with the next save.
    const existing = billCustomer(cart, typed);
    const hasOwn = hasCustomerDetails(existing);
    applyTableCart(cart, hasOwn ? typed : savedCustomerRef.current);
    if (cart.status !== 'CREATED') {
      closeTableBill(PAYMENT_STARTED);
      throw new Error(PAYMENT_STARTED);
    }
    const label = (c: BillCustomer) => c.customerName.trim() || c.customerPhone.trim();
    if (
      hasOwn &&
      hasCustomerDetails(typed) &&
      label(existing).toLowerCase() !== label(typed).toLowerCase()
    ) {
      notifyInfo(`This bill is for ${label(existing)}, not ${label(typed)}.`);
    } else if (hasOwn && isAnotherCustomer(existing, typed)) {
      const who = [existing.customerName, existing.customerPhone].filter(Boolean).join(', ');
      notifyInfo(`This bill is for another customer: ${who}.`);
    } else if (cart.items.length > 0) {
      notifyInfo('This table already has an open bill. Your items go on it.');
    }
    return purchaseId;
  };

  const saveTableItems = async (
    forTable: TableContext,
    lines: AddToCartDto['items'],
    items?: CartItem[],
  ): Promise<void> => {
    const release = holdCart();
    setError(null);
    try {
      await saveTableBill(async () => {
        const purchaseId = tableBillIdRef.current ?? (await openTableBill(forTable));
        const cart = await cartApi.add({ businessType: 'cafe', purchaseId, items: lines });
        applyTableCart(cart, savedCustomerRef.current, items);
      });
      refreshSellCatalog();
    } catch (err) {
      notifyTableError(forTable, err);
      throw err;
    } finally {
      release();
    }
  };

  /** Saves the customer on screen when the bill does not have it yet. Without a bill it waits. */
  const saveTableCustomer = async (forTable: TableContext): Promise<void> => {
    if (billClosedRef.current || sameCustomer(customerRef.current, savedCustomerRef.current)) {
      return;
    }
    try {
      await saveTableBill(async () => {
        const purchaseId = tableBillIdRef.current;
        const typed = customerRef.current;
        if (!purchaseId || sameCustomer(typed, savedCustomerRef.current)) return;
        const cart = await cartApi.add({
          businessType: 'cafe',
          purchaseId,
          items: [],
          ...customerRequest(typed),
        });
        applyTableCart(cart, typed);
      });
    } catch (err) {
      notifyTableError(forTable, err);
    }
  };
  saveOnLeaveRef.current = () => {
    if (table) void saveTableCustomer(table);
  };

  /** Waits until everything on screen is on the bill. On false it has shown what failed. */
  const flushTableSaves = async (forTable: TableContext): Promise<boolean> => {
    if (customerSyncTimerRef.current) clearTimeout(customerSyncTimerRef.current);
    void saveTableCustomer(forTable);
    const saved = await saveQueue.flush();
    if (billClosedRef.current) return false;
    if (!saved) setError(saveErrorRef.current);
    return saved;
  };

  /** One header or payment action at a time, with the screen held while it runs. */
  const runTableAction = async (action: () => Promise<void>): Promise<void> => {
    if (tableActionRef.current) return;
    tableActionRef.current = true;
    setTableActionRunning(true);
    const release = holdCart();
    setError(null);
    try {
      await action();
    } catch (err) {
      if (!billClosedRef.current) setError(errorText(err));
    } finally {
      tableActionRef.current = false;
      setTableActionRunning(false);
      release();
    }
  };

  /** Where an action ends, unless the cashier went elsewhere while it was saving. */
  const goFromTable = (to: string, options?: NavigateOptions) => {
    if (mountedRef.current) navigate(to, options);
  };
  /** Back to the tables: the board as a page, or the order panel closes. */
  const leaveTable = () => {
    if (mountedRef.current) hostRef.current?.onLeave();
  };

  const handleDineIn = (forTable: TableContext) =>
    runTableAction(async () => {
      if (!billClosedRef.current) {
        const next = canLeaveTable(
          await flushTableSaves(forTable),
          hasCustomerDetails(customerRef.current),
          // An empty bill does not keep the table, so its customer would be lost all the same.
          (tableCartRef.current?.items.length ?? 0) > 0,
        );
        if (next === 'confirm') setConfirmingLeave(true);
        if (next !== 'leave') return;
      }
      leaveTable();
    });

  const handleNewTableBill = (forTable: TableContext) =>
    runTableAction(async () => {
      if ((await flushTableSaves(forTable)) && mountedRef.current) hostRef.current?.onNewBill();
    });

  const handleCancelTableBill = () =>
    runTableAction(async () => {
      const purchaseId = tableBillIdRef.current;
      if (!purchaseId) return;
      await saveTableBill(async () => {
        await cartApi.cancelQuotation(purchaseId);
        billClosedRef.current = BILL_CLOSED;
      });
      leaveTable();
    });

  const payTableBill = (forTable: TableContext) =>
    runTableAction(async () => {
      const saved = await flushTableSaves(forTable);
      const purchaseId = tableBillIdRef.current;
      // Left while saving: starting payment would lock a bill nobody is looking at.
      if (!saved || !purchaseId || !mountedRef.current) return;
      await saveTableBill(() =>
        cartApi.updateStatus({ purchaseId, status: 'PENDING', paymentMethod: 'CASH' }),
      );
      goFromTable(tableCheckoutHref(forTable, purchaseId), { state: { purchaseId } });
    });

  /** The pay sheet opens on a bill that holds everything on screen (C1). */
  const openTablePaySheet = (forTable: TableContext) =>
    runTableAction(async () => {
      if ((await flushTableSaves(forTable)) && mountedRef.current) sellControlsRef.current?.pay();
    });

  /** Reads the bill named in the address; without one the first item will open it. */
  const initializeTableBill = async (forTable: TableContext): Promise<void> => {
    const purchaseId = hostRef.current?.purchaseId;
    if (purchaseId) {
      tableBillIdRef.current = purchaseId;
      try {
        const cart = await cartApi.get(purchaseId);
        if (cart.status === 'PENDING') {
          if (mountedRef.current) {
            navigate(tableCheckoutHref(forTable, purchaseId), {
              replace: true,
              state: { purchaseId },
            });
          }
          return;
        }
        applyTableCart(cart, customerRef.current);
      } catch (err) {
        closeTableBill(
          isBillClosedError(err)
            ? BILL_CLOSED
            : `Could not load this table's bill. Open the table again. (${errorText(err)})`,
        );
      }
    }
    setIsLoadingCart(false);
  };

  // Leaving by the sidebar or browser back still saves a customer typed a moment ago.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      saveOnLeaveRef.current();
      // The panel closed with the Back button: its saves still land, then the board is told (E9).
      const settled = hostRef.current?.onSettled;
      if (settled) void saveQueue.flush().then(() => settled());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A counter bill paid on the pay sheet: the next customer starts on a new, empty bill. */
  const handleCounterPaid = () => {
    void (async () => {
      setIsUpdatingCart(true);
      try {
        rememberOpenQuotationId(null);
        await ensureDefaultQuotation();
      } catch (err) {
        notifyError(err instanceof Error ? err.message : 'Failed to start a new bill');
      } finally {
        setIsUpdatingCart(false);
        setActiveLineId(null);
        focusScanBox();
      }
    })();
  };

  const handleNewQuotation = async () => {
    if (isUpdatingRef.current || isLoadingCart) {
      return;
    }
    setIsUpdatingCart(true);
    try {
      setSearchQuery('');
      setShowSearchDropdown(false);
      setError(null);
      if (customerSyncTimerRef.current) {
        clearTimeout(customerSyncTimerRef.current);
      }
      await syncCustomerToQuotation();
      await ensureDefaultQuotation();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to create quotation');
    } finally {
      setIsUpdatingCart(false);
      setActiveLineId(null);
      focusScanBox();
    }
  };

  const handleSelectQuotation = async (purchaseId: string) => {
    if (purchaseId === activePurchaseId || isUpdatingRef.current) {
      return;
    }
    setIsLoadingCart(true);
    try {
      if (customerSyncTimerRef.current) {
        clearTimeout(customerSyncTimerRef.current);
      }
      await syncCustomerToQuotation();
      await loadQuotation(purchaseId);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to load quotation');
    } finally {
      setIsLoadingCart(false);
    }
  };

  const handleCancelQuotation = async (purchaseId: string) => {
    if (!window.confirm('Cancel this quotation? Reserved stock will be released.')) {
      return;
    }
    setIsUpdatingCart(true);
    try {
      await cartApi.cancelQuotation(purchaseId);
      const list = await refreshQuotationList();
      if (activePurchaseId === purchaseId) {
        if (list.length > 0) {
          await loadQuotation(list[0].purchaseId);
        } else {
          await ensureDefaultQuotation();
        }
      }
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to cancel quotation');
    } finally {
      setIsUpdatingCart(false);
    }
  };

  const ensureActiveQuotationId = async (): Promise<string | null> => {
    if (activePurchaseId) {
      return activePurchaseId;
    }
    try {
      if (isEstimateMode) {
        return await ensureDefaultEstimate();
      }
      return await ensureDefaultQuotation();
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : isEstimateMode
          ? 'Failed to open estimate'
          : 'Failed to create quotation',
      );
      return null;
    }
  };

  useEffect(() => {
    if (isLoadingCart) return;
    const c = scanSellCustomerPrefillRef.current;
    if (!c || scanSellCustomerPrefillConsumedRef.current) return;
    // The picker names its quotation in the URL, but the page only adopts it once that cart has
    // loaded. Applying the customer before then wrote it to whichever quotation happened to be
    // open, renaming that one and leaving two quotations under the same customer.
    const targetPurchaseId = estimatePurchaseIdParam?.trim();
    if (targetPurchaseId && targetPurchaseId !== activePurchaseId) return;
    scanSellCustomerPrefillConsumedRef.current = true;
    scanSellCustomerPrefillRef.current = null;
    applySelectedCustomer(c);
    setCustomerSectionOpen(true);
    void syncCustomerToQuotation({
      customerId: c.customerId ?? '',
      customerName: c.name ?? '',
      customerPhone: c.phone ?? '',
      customerEmail: c.email ?? '',
      customerAddress: c.address ?? '',
      customerGstin: c.gstin ?? '',
      customerDlNo: c.dlNo ?? '',
      customerPan: c.pan ?? c.panNo ?? '',
      customerPartyType: c.partyType ?? 'CONSUMER',
    });
    // `location.key` matters as much as the cart: arriving from the customer
    // picker is a navigation to this same route, so the cart never reloads and
    // `isLoadingCart` never changes. Keyed only on that, this effect would not
    // run again and the customer left in the ref would never be applied.
  }, [isLoadingCart, location.key, activePurchaseId, estimatePurchaseIdParam]);

  /** Build CartItem[] from cart response, reusing existing inventoryItem when possible (no API calls). */
  const mergeCartResponseToItems = useCallback(
    (cart: CartResponse, previousItems: CartItem[]): CartItem[] => {
      return cart.items
        .filter((resItem) => !isMenuLine(resItem))
        .map((resItem: CheckoutItemResponse) => {
          const existing = previousItems.find((i) => i.inventoryItem.id === resItem.inventoryId);
          const availableUnits =
            (Array.isArray(resItem.availableUnits) && resItem.availableUnits.length > 0
              ? resItem.availableUnits
              : existing?.availableUnits) ?? [];
          const inferredBaseUnit =
            resItem.baseUnit?.trim() ??
            existing?.inventoryItem.baseUnit?.trim() ??
            availableUnits.find((u) => u.baseUnit)?.unit?.trim() ??
            null;
          const packUnitUqc =
            resItem.packUnitUqc?.trim() ??
            existing?.inventoryItem.packUnitUqc?.trim() ??
            existing?.inventoryItem.unitConversions?.unit?.trim() ??
            null;
          const saleUnit =
            resItem.saleUnit ??
            existing?.unit ??
            availableUnits.find((u) => !u.baseUnit)?.unit ??
            availableUnits[0]?.unit ??
            inferredBaseUnit ??
            'UNIT';
          const unitFactor = Math.max(
            1,
            toNumber(
              resItem.unitFactor,
              existing?.unitFactor ??
                (saleUnit === inferredBaseUnit ? 1 : toNumber(existing?.unitFactor, 1)),
            ),
          );
          const apiBaseQuantity = toNumber(
            resItem.baseQuantity,
            toNumber(resItem.quantity, 0) * unitFactor,
          );
          const quantity = toNumber(
            resItem.quantity,
            unitFactor > 0 ? apiBaseQuantity / unitFactor : apiBaseQuantity,
          );
          const resolvedLotId =
            resItem.inventoryId ??
            inventoryLotIdFromSellableRef(resItem.stockRef ?? resItem.sellableRef) ??
            '';
          const inventoryItem: InventoryItem = existing
            ? {
                ...existing.inventoryItem,
                saleAdditionalDiscount: lineSaleDiscountFromResponse(
                  resItem.saleAdditionalDiscount,
                  existing.inventoryItem.saleAdditionalDiscount,
                ),
                sgst: resItem.sgst ?? existing.inventoryItem.sgst,
                cgst: resItem.cgst ?? existing.inventoryItem.cgst,
                billingMode: normalizeBillingMode(
                  resItem.billingMode ?? existing.inventoryItem.billingMode,
                ),
                baseUnit: inferredBaseUnit ?? existing.inventoryItem.baseUnit,
                packUnitUqc: packUnitUqc ?? existing.inventoryItem.packUnitUqc,
                availableUnits,
                unitConversions:
                  existing.inventoryItem.unitConversions ??
                  (packUnitUqc && unitFactor > 1
                    ? { unit: packUnitUqc, factor: unitFactor }
                    : null),
                purchaseAdditionalDiscount:
                  resItem.purchaseAdditionalDiscount ??
                  existing.inventoryItem.purchaseAdditionalDiscount ??
                  null,
                purchaseSchemeType:
                  resItem.purchaseSchemeType ?? existing.inventoryItem.purchaseSchemeType ?? null,
                purchaseSchemePayFor:
                  resItem.purchaseSchemePayFor ??
                  existing.inventoryItem.purchaseSchemePayFor ??
                  null,
                purchaseSchemeFree:
                  resItem.purchaseSchemeFree ?? existing.inventoryItem.purchaseSchemeFree ?? null,
                purchaseSchemePercentage:
                  resItem.purchaseSchemePercentage ??
                  existing.inventoryItem.purchaseSchemePercentage ??
                  null,
              }
            : {
                id: resolvedLotId,
                lotId: resolvedLotId,
                barcode: null,
                name: resItem.name,
                description: null,
                companyName: null,
                maximumRetailPrice: resItem.maximumRetailPrice,
                costPrice: resItem.costPrice ?? 0,
                priceToRetail: resItem.priceToRetail,
                receivedCount: 0,
                soldCount: 0,
                currentCount: 999999,
                location: '',
                expiryDate: '',
                shopId: cart.shopId,
                saleAdditionalDiscount: resItem.saleAdditionalDiscount ?? null,
                sgst: resItem.sgst ?? null,
                cgst: resItem.cgst ?? null,
                billingMode: normalizeBillingMode(resItem.billingMode ?? cart.billingMode),
                baseUnit: inferredBaseUnit ?? undefined,
                packUnitUqc: packUnitUqc ?? undefined,
                unitConversions:
                  packUnitUqc && unitFactor > 1 ? { unit: packUnitUqc, factor: unitFactor } : null,
                availableUnits,
                pricingId: resItem.pricingId ?? undefined,
                purchaseAdditionalDiscount: resItem.purchaseAdditionalDiscount ?? null,
                purchaseSchemeType: resItem.purchaseSchemeType ?? null,
                purchaseSchemePayFor: resItem.purchaseSchemePayFor ?? null,
                purchaseSchemeFree: resItem.purchaseSchemeFree ?? null,
                purchaseSchemePercentage: resItem.purchaseSchemePercentage ?? null,
              };
          return {
            lineRef: resItem.lineRef,
            inventoryItem,
            unit: saleUnit,
            baseQuantity: apiBaseQuantity,
            unitFactor,
            availableUnits,
            quantity,
            price: resItem.priceToRetail,
            schemeType: resItem.schemeType ?? null,
            schemePayFor: resItem.schemePayFor ?? null,
            schemeFree: resItem.schemeFree ?? null,
            schemePercentage: resItem.schemePercentage ?? null,
          };
        });
    },
    [normalizeBillingMode, toNumber],
  );

  const getEffectiveAdditionalDiscount = useCallback(
    (inventoryId: string, item: CartItem) =>
      additionalDiscountOverrides[inventoryId] ?? item.inventoryItem.saleAdditionalDiscount ?? null,
    [additionalDiscountOverrides],
  );

  useEffect(() => {
    if (isLoadingCart || !activePurchaseId || suppressCustomerSyncRef.current) {
      return undefined;
    }
    if (customerSyncTimerRef.current) {
      clearTimeout(customerSyncTimerRef.current);
    }
    customerSyncTimerRef.current = setTimeout(() => {
      void syncCustomerToQuotation();
    }, 800);
    return () => {
      if (customerSyncTimerRef.current) {
        clearTimeout(customerSyncTimerRef.current);
      }
    };
  }, [
    customerId,
    customerName,
    customerEmail,
    customerAddress,
    customerPartyType,
    customerGstin,
    customerDlNo,
    customerPan,
    activePurchaseId,
    isLoadingCart,
  ]);

  const syncCartToAPI = async (
    items: CartItem[],
    changedItemId?: string,
    quantityDelta?: number,
    originalItem?: CartItem,
    overrides?: Record<string, number | null>,
    saleAdditionalDiscountUpdate?: {
      inventoryId: string;
      saleAdditionalDiscount: number | null;
    },
    schemeUpdate?: {
      inventoryId: string;
      schemePayFor?: number | null;
      schemeFree?: number | null;
      schemePercentage?: number | null;
    },
    priceToRetailUpdate?: { inventoryId: string; priceToRetail: number },
    baseQuantityDeltaMode = false,
    rateNameUpdate?: { inventoryId: string; rateName: string },
  ) => {
    // Prevent duplicate full-cart syncs; allow item-specific updates (scheme, discount, price, rate) so they are not dropped
    const isItemSpecificUpdate =
      schemeUpdate != null ||
      saleAdditionalDiscountUpdate != null ||
      priceToRetailUpdate != null ||
      rateNameUpdate != null;
    if (!table && isUpdatingRef.current && !isItemSpecificUpdate) {
      return;
    }

    const thisSyncVersion = ++syncVersionRef.current;

    type CartItemPayload = {
      id: string;
      lineRef?: string;
      unit?: string;
      quantity?: number;
      baseQuantity?: number;
      priceToRetail?: number;
      saleAdditionalDiscount?: number | null;
      schemePayFor?: number | null;
      schemeFree?: number | null;
      schemeType?: 'FIXED_UNITS' | 'PERCENTAGE' | null;
      schemePercentage?: number | null;
      rateName?: string;
    };

    const effectiveOverrides = overrides ?? additionalDiscountOverrides;
    // A lot new to the cart sends only a disc the user typed, so the backend can apply the
    // batch's default rule rate (or the batch's own disc) itself.
    const withItemFields = (
      base: CartItemPayload,
      cartItem?: CartItem,
      isNewLine = false,
    ): CartItemPayload => {
      let result = { ...base };
      if (cartItem != null) {
        const addDisc = saleDiscountToSend(
          effectiveOverrides,
          cartItem.inventoryItem.id,
          cartItem.inventoryItem.saleAdditionalDiscount,
          isNewLine,
        );
        if (addDisc !== undefined) {
          result = { ...result, saleAdditionalDiscount: addDisc };
        }
        const hasPercentage =
          cartItem.schemePercentage !== undefined && cartItem.schemePercentage !== null;
        const hasUnits =
          (cartItem.schemePayFor !== undefined && cartItem.schemePayFor !== null) ||
          (cartItem.schemeFree !== undefined && cartItem.schemeFree !== null);

        if (hasPercentage) {
          result = {
            ...result,
            schemeType: 'PERCENTAGE',
            schemePercentage: cartItem.schemePercentage ?? null,
          };
        } else if (hasUnits) {
          result = {
            ...result,
            schemeType: 'FIXED_UNITS',
            schemePayFor: cartItem.schemePayFor ?? null,
            schemeFree: cartItem.schemeFree ?? null,
          };
        }
      }
      return result;
    };

    const withAdditionalDiscount = (
      id: string,
      unit: string,
      quantity: number,
      baseQuantity: number,
      priceToRetail: number,
      cartItem?: CartItem,
      isNewLine = false,
    ) => withItemFields({ id, unit, quantity, baseQuantity, priceToRetail }, cartItem, isNewLine);

    if (!table) {
      isUpdatingRef.current = true;
      setIsUpdatingCart(true);
    }
    try {
      let targetPurchaseId = activePurchaseId;
      const hasPositiveQty = items.some((item) => item.quantity > 0 || item.baseQuantity > 0);
      if (!table && !targetPurchaseId && hasPositiveQty) {
        targetPurchaseId = await ensureActiveQuotationId();
        if (!targetPurchaseId) {
          return;
        }
      }

      let itemsToSend: CartItemPayload[];

      if (rateNameUpdate) {
        // Rate picked: send id + unit + rateName only; the cart puts the rate's price, disc and
        // scheme on the line and the merge below takes them from the response.
        const item = items.find((i) => i.inventoryItem.id === rateNameUpdate.inventoryId);
        if (!item) {
          isUpdatingRef.current = false;
          setIsUpdatingCart(false);
          return;
        }
        itemsToSend = [
          { id: item.inventoryItem.id, unit: item.unit, rateName: rateNameUpdate.rateName },
        ];
      } else if (priceToRetailUpdate) {
        // Only price to retail changed: send id + priceToRetail (no quantity/baseQuantity)
        const item = items.find((i) => i.inventoryItem.id === priceToRetailUpdate.inventoryId);
        if (!item) {
          isUpdatingRef.current = false;
          setIsUpdatingCart(false);
          return;
        }
        itemsToSend = [
          {
            id: item.inventoryItem.id,
            unit: item.unit,
            priceToRetail: priceToRetailUpdate.priceToRetail,
          },
        ];
      } else if (schemeUpdate) {
        // Only scheme changed: send id + scheme info (no quantity/baseQuantity)
        const item = items.find((i) => i.inventoryItem.id === schemeUpdate.inventoryId);
        if (!item) {
          isUpdatingRef.current = false;
          setIsUpdatingCart(false);
          return;
        }
        const hasPercentage =
          schemeUpdate.schemePercentage !== undefined && schemeUpdate.schemePercentage !== null;
        const hasUnits =
          (schemeUpdate.schemePayFor !== undefined && schemeUpdate.schemePayFor !== null) ||
          (schemeUpdate.schemeFree !== undefined && schemeUpdate.schemeFree !== null);
        itemsToSend = [
          {
            id: item.inventoryItem.id,
            unit: item.unit,
            priceToRetail: item.price,
            ...(hasPercentage
              ? {
                  schemeType: 'PERCENTAGE' as const,
                  schemePercentage: schemeUpdate.schemePercentage ?? null,
                }
              : {}),
            ...(!hasPercentage && hasUnits
              ? {
                  schemeType: 'FIXED_UNITS' as const,
                  schemePayFor: schemeUpdate.schemePayFor ?? null,
                  schemeFree: schemeUpdate.schemeFree ?? null,
                }
              : {}),
          },
        ];
      } else if (saleAdditionalDiscountUpdate) {
        // Only discount changed: send id + saleAdditionalDiscount (no quantity/baseQuantity)
        const item = items.find(
          (i) => i.inventoryItem.id === saleAdditionalDiscountUpdate.inventoryId,
        );
        if (!item) {
          isUpdatingRef.current = false;
          setIsUpdatingCart(false);
          return;
        }
        const addDisc = saleAdditionalDiscountUpdate.saleAdditionalDiscount;
        itemsToSend = [
          {
            id: item.inventoryItem.id,
            unit: item.unit,
            priceToRetail: item.price,
            ...(addDisc !== null && addDisc !== undefined
              ? { saleAdditionalDiscount: addDisc }
              : {}),
          } as CartItemPayload,
        ];
      } else if (changedItemId && quantityDelta !== undefined) {
        // Only send the changed item with the delta quantity (1 for increment, -1 for decrement)
        // At a table the tapped line is the one meant, also when another holds the same lot.
        const changedItem =
          (table && originalItem) || items.find((item) => item.inventoryItem.id === changedItemId);
        if (changedItem) {
          const effectiveBaseDelta = baseQuantityDeltaMode
            ? quantityDelta
            : quantityDelta * Math.max(1, changedItem.unitFactor);
          const effectiveQuantityDelta = baseQuantityDeltaMode ? 0 : quantityDelta;
          const isNewLine =
            quantityDelta > 0 &&
            !(cartData?.items ?? []).some(
              (ci: CheckoutItemResponse) => ci.inventoryId === changedItemId,
            );
          // Send the actual delta value (1 for +, -1 for -)
          const payload = withAdditionalDiscount(
            changedItem.inventoryItem.id,
            changedItem.unit,
            effectiveQuantityDelta,
            effectiveBaseDelta,
            changedItem.price,
            changedItem,
            isNewLine,
          );
          itemsToSend = [
            changedItem.lineRef ? { ...payload, lineRef: changedItem.lineRef } : payload,
          ];
        } else {
          // Item was removed from local state (quantity became 0)
          // We still need to send it to API with -1 to remove it from cart
          // Use the originalItem passed as parameter, or find it from cartData
          const itemToRemove =
            originalItem ||
            (() => {
              const cartItem = cartData?.items.find(
                (ci: CheckoutItemResponse) => ci.inventoryId === changedItemId,
              );
              return cartItem
                ? {
                    inventoryItem: {
                      id: changedItemId,
                      lotId: '',
                      barcode: null,
                      name: cartItem.name,
                      description: null,
                      companyName: null,
                      maximumRetailPrice: cartItem.maximumRetailPrice,
                      costPrice: 0,
                      priceToRetail: cartItem.priceToRetail,
                      receivedCount: 0,
                      soldCount: 0,
                      currentCount: 0,
                      location: '',
                      expiryDate: '',
                      shopId: '',
                      additionalDiscount: null,
                    },
                    quantity: 0,
                    unit: cartItem.saleUnit ?? 'UNIT',
                    baseQuantity: toNumber(cartItem.baseQuantity, 0),
                    unitFactor: Math.max(1, toNumber(cartItem.unitFactor, 1)),
                    availableUnits: cartItem.availableUnits ?? [],
                    price: cartItem.priceToRetail,
                    schemePayFor: cartItem.schemePayFor ?? null,
                    schemeFree: cartItem.schemeFree ?? null,
                  }
                : null;
            })();

          if (itemToRemove) {
            const effectiveBaseDelta = baseQuantityDeltaMode
              ? quantityDelta
              : quantityDelta * Math.max(1, itemToRemove.unitFactor);
            const effectiveQuantityDelta = baseQuantityDeltaMode ? 0 : quantityDelta;
            itemsToSend = [
              withAdditionalDiscount(
                changedItemId,
                itemToRemove.unit,
                effectiveQuantityDelta,
                effectiveBaseDelta,
                itemToRemove.price,
              ),
            ];
          } else {
            // Fallback: send all remaining items
            itemsToSend = items.map((item) =>
              withAdditionalDiscount(
                item.inventoryItem.id,
                item.unit,
                item.quantity,
                item.baseQuantity,
                item.price,
                item,
              ),
            );
          }
        }
      } else {
        // Send all items (for initial load or bulk operations)
        itemsToSend = items.map((item) =>
          withAdditionalDiscount(
            item.inventoryItem.id,
            item.unit,
            item.quantity,
            item.baseQuantity,
            item.price,
            item,
          ),
        );
      }

      if (table) {
        await saveTableItems(table, itemsToSend, items);
        return;
      }

      const cartPayload = {
        businessType: cartBusinessType,
        ...(targetPurchaseId && { purchaseId: targetPurchaseId }),
        items: itemsToSend,
        ...(customerName && { customerName }),
        ...(customerAddress && { customerAddress }),
        ...(customerPhone && { customerPhone }),
        ...(customerEmail && { customerEmail }),
        ...(customerId.trim() && { customerId: customerId.trim() }),
        ...(customerGstin && { customerGstin }),
        ...(customerDlNo && { customerDlNo }),
        ...(customerPan && { customerPan }),
        ...(customerPartyType && { customerPartyType }),
      };

      const updatedCart = await cartApi.add(cartPayload);
      // Only apply if no newer sync started (prevents stale response overwriting e.g. 15 with 10)
      if (thisSyncVersion !== syncVersionRef.current) return;
      setCartData(updatedCart);
      setActivePurchaseId(updatedCart.purchaseId);
      rememberOpenQuotationId(updatedCart.purchaseId);
      // Merge response into local state (no extra inventory/search API calls)
      setCartItems(mergeCartResponseToItems(updatedCart, items));
      void refreshQuotationList();
      if (searchQuery.trim()) {
        void runSearch(searchQuery.trim(), searchPage, searchPageSize, false);
      }
      refreshSellCatalog();
      setError(null);
    } catch (err) {
      // A table save has already shown its error and the bill as it is.
      if (table) throw err;
      // Handle API errors - might include stock validation errors
      const errorMessage = err instanceof Error ? err.message : 'Failed to update cart';
      if (errorMessage.includes('Cannot mix REGULAR and BASIC inventory items in a single cart')) {
        const mixedModeMessage = 'Cannot mix REGULAR and BASIC inventory items in a single cart';
        setError(mixedModeMessage);
        notifyError(mixedModeMessage);
      } else {
        notifyError(errorMessage);
      }
      // Revert to previous cart state on error by reloading cart (only if still latest sync)
      if (thisSyncVersion === syncVersionRef.current) {
        try {
          const reloadId = activePurchaseId ?? cartData?.purchaseId;
          if (!reloadId) return;
          const currentCart = await cartApi.get(reloadId);
          if (thisSyncVersion !== syncVersionRef.current) return;
          setCartData(currentCart);
          setCartItems(mergeCartResponseToItems(currentCart, items));
        } catch {
          // If reload fails, just show the error
        }
      }
      throw err;
    } finally {
      if (!table) {
        setIsUpdatingCart(false);
        isUpdatingRef.current = false;
      }
    }
  };

  const handleAddToCart = async (item: InventoryItem, price?: number) => {
    if (addsLocked) {
      notifyError(addsLocked);
      return false;
    }
    // Use sellingPrice (effective) as default, or override with provided price
    const finalPrice = price !== undefined ? price : item.sellingPrice ?? item.priceToRetail;
    const incomingMode = normalizeBillingMode(item.billingMode);
    const activeMode = normalizeBillingMode(
      cartData?.billingMode ?? cartItems[0]?.inventoryItem.billingMode,
    );

    if (finalPrice <= 0) {
      notifyError('Please enter a valid price');
      return false;
    }

    const availableBase = getShopAvailableBaseCount(item);
    if (availableBase <= 0) {
      notifyError('Product is out of stock');
      return false;
    }

    if (cartItems.length > 0 && activeMode !== incomingMode) {
      notifyError('Cannot mix REGULAR and BASIC inventory items in a single cart');
      return false;
    }

    setShowSearchDropdown(false);

    /** The lines with one more of this item; null when stock does not allow it. */
    const withOneMore = (prev: CartItem[]): CartItem[] | null => {
      const existingItem = prev.find((cartItem) => cartItem.inventoryItem.id === item.id);

      let updatedItems: CartItem[];
      if (existingItem) {
        // Update quantity if item already in cart
        const newQuantity = existingItem.quantity + 1;
        const newBaseQuantity = existingItem.baseQuantity + existingItem.unitFactor;
        const availableBase = getCartAvailableBaseCount(item, existingItem.baseQuantity);
        if (availableBase > 0 && newBaseQuantity > availableBase) {
          notifyError(`Only ${availableBase} items available in stock`);
          return null;
        }
        updatedItems = prev.map((cartItem) =>
          cartItem.inventoryItem.id === item.id
            ? {
                ...cartItem,
                quantity: newQuantity,
                baseQuantity: newBaseQuantity,
              }
            : cartItem,
        );
      } else {
        const defaultUnit = getDefaultUnit(item);
        const unitFactor = getUnitFactorForUnit(item, defaultUnit, 1);
        const availableUnits = getAvailableUnitsFromInventory(item);
        const baseQuantity = unitFactor;
        const availableBase = getShopAvailableBaseCount(item);
        if (availableBase > 0 && availableBase < baseQuantity) {
          notifyError('Product is out of stock');
          return null;
        }
        updatedItems = [
          ...prev,
          {
            inventoryItem: { ...item, billingMode: incomingMode },
            unit: defaultUnit,
            baseQuantity,
            unitFactor,
            availableUnits,
            quantity: 1,
            price: finalPrice,
          },
        ];
      }

      return updatedItems;
    };

    let saved: Promise<boolean> | null = null;
    if (table) {
      const updatedItems = withOneMore(cartItems);
      if (!updatedItems) return false;
      saved = syncCartToAPI(updatedItems, item.id, 1).then(
        () => true,
        () => false,
      );
    } else {
      setCartItems((prev) => {
        const updatedItems = withOneMore(prev);
        if (!updatedItems) return prev;
        // Sync to API - only send the changed item with quantity: 1
        syncCartToAPI(updatedItems, item.id, 1);
        return updatedItems;
      });
    }
    setError(null);
    setActiveLineId(item.id);
    // The counter is ready for the next scan: empty box, cursor in it (spec D2).
    setSearchQuery('');
    setSearchResults([]);
    lastSearchedQuery.current = '';
    focusScanBox();
    return saved ?? true;
  };
  directAddRef.current = (item) => {
    void handleAddToCart(item).then((added) => {
      if (added) notifySuccess(`Added ${item.name || 'product'}`);
    });
  };

  const handleUpdateQuantity = async (
    id: string,
    delta: number,
    isBaseUnitSelected = false,
    tapped?: CartItem,
  ) => {
    const originalItem = tapped ?? cartItems.find((item) => item.inventoryItem.id === id);

    if (!originalItem) return;

    const baseDelta = isBaseUnitSelected ? delta : delta * Math.max(1, originalItem.unitFactor);
    const newBaseQuantity = originalItem.baseQuantity + baseDelta;
    const factor = Math.max(1, originalItem.unitFactor);
    const newQuantity = Number((newBaseQuantity / factor).toFixed(3));

    const availableBase = getCartAvailableBaseCount(
      originalItem.inventoryItem,
      originalItem.baseQuantity,
    );
    if (availableBase < 999999 && newBaseQuantity > availableBase) {
      setError(`Only ${availableBase} items available in stock`);
      throw new Error('Stock exceeded');
    }

    await syncCartToAPI(
      cartItems,
      id,
      delta,
      tapped,
      undefined,
      undefined,
      undefined,
      undefined,
      isBaseUnitSelected,
    );
    // The answer is already shown, and may count what another cashier added.
    if (table) return;

    setCartItems((prev) =>
      prev
        .map((item) =>
          item.inventoryItem.id === id
            ? {
                ...item,
                quantity: newQuantity,
                baseQuantity: newBaseQuantity,
              }
            : item,
        )
        .filter((item) => item.baseQuantity > 0),
    );
  };

  const handleRemoveItem = (id: string, tapped?: CartItem) => {
    setActiveLineId((current) => {
      if (current !== id) return current;
      const rest = cartItems.filter((item) => item.inventoryItem.id !== id);
      return rest[rest.length - 1]?.inventoryItem.id ?? null;
    });
    if (table) {
      const removed = tapped ?? cartItems.find((item) => item.inventoryItem.id === id);
      if (!removed) return;
      const rest = cartItems.filter((item) => item !== removed);
      syncCartToAPI(rest, id, -removed.quantity, removed).catch(() => undefined);
      return;
    }
    setCartItems((prev) => {
      // Find the item being removed to get its quantity and price
      const itemToRemove = prev.find((item) => item.inventoryItem.id === id);
      if (!itemToRemove) {
        return prev;
      }

      // Remove from local state
      const updatedItems = prev.filter((item) => item.inventoryItem.id !== id);

      // Sync to API - send the item with negative quantity (remove all)
      syncCartToAPI(updatedItems, id, -itemToRemove.quantity, itemToRemove);
      return updatedItems;
    });
  };

  /**
   * Cafe menu lines are simple (no lots/units/schemes), so they bypass the
   * inventory-centric syncCartToAPI path and post deltas directly, then
   * reconcile from the server response.
   */
  // Resolves false when the write failed, so a caller (the KOT withdrawal confirm) can tell a
  // reduction that landed from one that did not.
  const applyMenuCartDelta = async (
    sellableRef: string,
    delta: number,
    lineRef?: string | null,
  ): Promise<boolean> => {
    // Names the tapped line, for a bill that holds one dish on several.
    const changed = { sellableRef, quantity: delta, ...(lineRef ? { lineRef } : {}) };
    if (table && delta !== 0) {
      return saveTableItems(table, [changed]).then(
        () => true,
        () => false,
      );
    }
    if (delta === 0 || isUpdatingRef.current) {
      return true;
    }
    isUpdatingRef.current = true;
    setIsUpdatingCart(true);
    setError(null);
    try {
      let targetPurchaseId = activePurchaseId;
      if (!targetPurchaseId) {
        if (delta <= 0) return true;
        targetPurchaseId = await ensureActiveQuotationId();
        if (!targetPurchaseId) return true;
      }
      const updated = await cartApi.add({
        businessType: cartBusinessType,
        purchaseId: targetPurchaseId,
        items: [changed],
      });
      applyCartToState(updated, cartItems);
      await refreshQuotationList();
      refreshSellCatalog();
      return true;
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to update order');
      return false;
    } finally {
      isUpdatingRef.current = false;
      setIsUpdatingCart(false);
    }
  };

  const handleAddMenuItem = async (item: MenuItem, rate?: MenuRate, picks?: MenuChoice[]) => {
    if (addsLocked) {
      notifyError(addsLocked);
      return;
    }
    if (item.available === false) {
      notifyError('This item is unavailable');
      return;
    }
    // A portioned item has no single price, so adding one without a portion would bill an
    // amount nobody chose. The catalog's picker supplies the portion; nothing else may.
    const hasPortions = (item.rates ?? []).some((r) => r.id?.trim() && r.name?.trim());
    if (hasPortions && !rate?.id?.trim()) {
      notifyError(`Choose a portion for "${item.name}"`);
      return;
    }
    setShowSearchDropdown(false);
    // Only the frozen rate and extra ids go on the wire; the price is resolved server-side from
    // the menu, and the API refuses a dish whose required extras are missing.
    await applyMenuCartDelta(menuSellableRefWithChoices(item.id, rate?.id ?? null, picks ?? []), 1);
  };

  const handleAddDirectStock = (item: InventoryItem) => {
    void handleAddToCart(item);
  };

  // Two lines can hold one dish, so these take the line that was tapped, not the first of its ref.
  // The API carries a reduction bigger than the first such line over to the next one.
  const handleMenuSetQuantity = async (
    line: CheckoutItemResponse,
    newQty: number,
  ): Promise<boolean> => {
    const sellableRef = lineSellableRef(line);
    const delta = Math.trunc(newQty) - Math.trunc(Number(line.quantity));
    if (!sellableRef || delta === 0) return true;
    return applyMenuCartDelta(sellableRef, delta, line.lineRef);
  };

  const handleMenuNote = async (line: CheckoutItemResponse, note: string): Promise<boolean> => {
    const sellableRef = lineSellableRef(line);
    if (!sellableRef) return false;
    const change = { sellableRef, lineRef: line.lineRef, note };
    if (table) {
      const release = holdCart();
      setError(null);
      try {
        await saveTableBill(async () => {
          const purchaseId = tableBillIdRef.current;
          if (!purchaseId) return;
          applyTableCart(await cartApi.setLineNote(purchaseId, change), savedCustomerRef.current);
        });
        return true;
      } catch (err) {
        notifyTableError(table, err);
        return false;
      } finally {
        release();
      }
    }
    if (!activePurchaseId || isUpdatingRef.current) return false;
    isUpdatingRef.current = true;
    setIsUpdatingCart(true);
    try {
      applyCartToState(await cartApi.setLineNote(activePurchaseId, change), cartItems);
      return true;
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to save the note');
      return false;
    } finally {
      isUpdatingRef.current = false;
      setIsUpdatingCart(false);
    }
  };

  const handleMenuRemove = (line: CheckoutItemResponse): Promise<boolean> =>
    handleMenuSetQuantity(line, 0);

  const forgetPickedRate = (inventoryId: string) => {
    setPickedRateNames((prev) => {
      if (!(inventoryId in prev)) return prev;
      const next = { ...prev };
      delete next[inventoryId];
      return next;
    });
  };

  const handleAdditionalDiscountChange = (inventoryId: string, value: number | null) => {
    forgetPickedRate(inventoryId);
    const next = { ...additionalDiscountOverrides, [inventoryId]: value };
    setAdditionalDiscountOverrides(next);
    // Send only this item to API (id + additionalDiscount), like quantity update
    syncCartToAPI(cartItems, undefined, undefined, undefined, undefined, {
      inventoryId,
      saleAdditionalDiscount: value,
    });
  };

  const handleSchemeChange = (
    inventoryId: string,
    schemePayFor: number | null,
    schemeFree: number | null,
  ) => {
    forgetPickedRate(inventoryId);
    setCartItems((prev) =>
      prev.map((item) =>
        item.inventoryItem.id === inventoryId
          ? {
              ...item,
              schemeType: 'FIXED_UNITS',
              schemePayFor,
              schemeFree,
              schemePercentage: null,
            }
          : item,
      ),
    );
    syncCartToAPI(cartItems, undefined, undefined, undefined, undefined, undefined, {
      inventoryId,
      schemePayFor,
      schemeFree,
      schemePercentage: null,
    });
  };

  const handleSchemePercentageChange = (inventoryId: string, schemePercentage: number | null) => {
    forgetPickedRate(inventoryId);
    setCartItems((prev) =>
      prev.map((item) =>
        item.inventoryItem.id === inventoryId
          ? {
              ...item,
              schemeType: 'PERCENTAGE',
              schemePercentage,
              schemePayFor: null,
              schemeFree: null,
            }
          : item,
      ),
    );
    syncCartToAPI(cartItems, undefined, undefined, undefined, undefined, undefined, {
      inventoryId,
      schemePercentage,
      schemePayFor: null,
      schemeFree: null,
    });
  };

  const handleSellingPriceChange = (inventoryId: string, priceToRetail: number) => {
    forgetPickedRate(inventoryId);
    setCartItems((prev) =>
      prev.map((item) =>
        item.inventoryItem.id === inventoryId ? { ...item, price: priceToRetail } : item,
      ),
    );
    syncCartToAPI(cartItems, undefined, undefined, undefined, undefined, undefined, undefined, {
      inventoryId,
      priceToRetail,
    });
  };

  /**
   * A rule rate sends its name, and with rate rules on MRP / PTR / Cost send their system name
   * (`rateName` only); the line takes price, disc and scheme from the cart response, and the
   * line's typed disc is dropped so the next sync does not resend it over the new one. Without
   * rate rules MRP / PTR / Cost send the batch price, as before rate rules; legacy rates keep the
   * price path. Only a rule rate's name is remembered in `pickedRateNames`.
   */
  const handleRatePick = (inventoryId: string, options: RateOption[], value: string) => {
    const request = ratePickRequest(options, value, rateRulesOn);
    if (!request) return;
    if ('priceToRetail' in request) {
      handleSellingPriceChange(inventoryId, request.priceToRetail);
      return;
    }
    const nextOverrides = clearDiscountOverride(additionalDiscountOverrides, inventoryId);
    setAdditionalDiscountOverrides(nextOverrides);
    const ruleRateName = pickedRuleRateName(options, value);
    if (ruleRateName) {
      setPickedRateNames((prev) => ({ ...prev, [inventoryId]: ruleRateName }));
    } else {
      forgetPickedRate(inventoryId);
    }
    syncCartToAPI(
      cartItems,
      undefined,
      undefined,
      undefined,
      nextOverrides,
      undefined,
      undefined,
      undefined,
      false,
      { inventoryId, rateName: request.rateName },
    ).catch(() => forgetPickedRate(inventoryId));
  };

  const handleUnitChange = (inventoryId: string, unit: string) => {
    forgetPickedRate(inventoryId);
    setCartItems((prev) => {
      const updatedItems = prev.map((item) => {
        if (item.inventoryItem.id !== inventoryId) return item;
        const nextFactor = getUnitFactorForUnit(item.inventoryItem, unit, item.unitFactor);
        const preservedBaseQty = Math.max(
          1,
          toNumber(item.baseQuantity, item.quantity * Math.max(1, item.unitFactor)),
        );
        const nextQty =
          nextFactor > 0 ? Number((preservedBaseQty / nextFactor).toFixed(3)) : preservedBaseQty;
        // Keep line total: price is always per selected unit (PAC ₹120 → TBS ₹12 when qty 10).
        const lineTotal = item.price * item.quantity;
        const nextPrice = nextQty > 0 ? Math.round((lineTotal / nextQty) * 100) / 100 : item.price;
        const next = {
          ...item,
          unit,
          unitFactor: nextFactor,
          baseQuantity: preservedBaseQty,
          quantity: nextQty,
          price: nextPrice,
        };
        return next;
      });
      syncCartToAPI(updatedItems, inventoryId, 0);
      return updatedItems;
    });
  };

  const handleClearCart = async () => {
    // Its key works while a save runs, and would remove the lines on screen a second time.
    if (table && holdsRef.current > 0) return;
    // Get current cart items before clearing
    const currentItems = [...cartItems];
    // Cafe menu lines are tracked on cartData, not cartItems.
    const menuRemovals = menuCartLines
      .map((line) => {
        const ref = lineSellableRef(line);
        const qty = Math.trunc(Number(line.quantity));
        if (!ref || qty <= 0) return null;
        return { sellableRef: ref, quantity: -qty };
      })
      .filter((d): d is { sellableRef: string; quantity: number } => d != null);
    const itemsToSend = [
      ...currentItems.map((item) => ({
        id: item.inventoryItem.id,
        unit: item.unit,
        quantity: -item.quantity, // Negative quantity to remove all
        baseQuantity: -item.baseQuantity,
        priceToRetail: item.price,
      })),
      ...menuRemovals,
    ];

    if (table) {
      if (itemsToSend.length > 0) {
        await saveTableItems(table, itemsToSend).catch(() => undefined);
      }
      setActiveLineId(null);
      focusScanBox();
      return;
    }

    // Clear local state
    setCartItems([]);
    setAdditionalDiscountOverrides({});
    setPickedRateNames({});
    setError(null);

    // Send all items with negative quantities to remove them from cart
    if (currentItems.length > 0 || menuRemovals.length > 0) {
      setIsUpdatingCart(true);
      try {
        const cartPayload = {
          businessType: cartBusinessType,
          ...(activePurchaseId && { purchaseId: activePurchaseId }),
          items: itemsToSend,
          ...(customerId && { customerId }),
          ...(customerName && { customerName }),
          ...(customerAddress && { customerAddress }),
          ...(customerPhone && { customerPhone }),
          ...(customerEmail && { customerEmail }),
          ...(customerGstin && { customerGstin }),
          ...(customerDlNo && { customerDlNo }),
          ...(customerPan && { customerPan }),
          ...(customerPartyType && { customerPartyType }),
        };

        const updatedCart = await cartApi.add(cartPayload);
        setCartData(updatedCart);
        void refreshQuotationList();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to clear cart';
        notifyError(errorMessage);
        // Reload cart on error to restore state
        try {
          if (activePurchaseId) {
            await loadQuotation(activePurchaseId);
          } else {
            await initializeQuotations();
          }
        } catch {
          // If reload fails, just show the error
        }
      } finally {
        setIsUpdatingCart(false);
      }
    } else {
      // If cart is already empty, just clear the data
      setCartData(null);
    }
    setActiveLineId(null);
    focusScanBox();
  };

  const calculateSubtotal = () => {
    return (
      cartData?.subTotal ?? cartItems.reduce((total, item) => total + item.price * item.quantity, 0)
    );
  };

  const cartBillingMode = normalizeBillingMode(
    cartData?.billingMode ?? cartItems[0]?.inventoryItem.billingMode,
  );

  const calculateSGST = () => {
    if (cartBillingMode === 'BASIC') {
      return 0;
    }
    if (cartData?.sgstAmount !== undefined && cartData?.sgstAmount !== null) {
      return cartData.sgstAmount;
    }
    // Fallback: calculate 4.5% if not provided
    return calculateSubtotal() * 0.045;
  };

  const calculateCGST = () => {
    if (cartBillingMode === 'BASIC') {
      return 0;
    }
    if (cartData?.cgstAmount !== undefined && cartData?.cgstAmount !== null) {
      return cartData.cgstAmount;
    }
    // Fallback: calculate 4.5% if not provided
    return calculateSubtotal() * 0.045;
  };

  const calculateTax = () => {
    if (cartBillingMode === 'BASIC') {
      return 0;
    }
    if (cartData?.taxTotal !== undefined && cartData?.taxTotal !== null) {
      return cartData.taxTotal;
    }
    // Fallback: sum of SGST and CGST
    return calculateSGST() + calculateCGST();
  };

  const calculateTotal = () => {
    if (cartData?.grandTotal !== undefined && cartData?.grandTotal !== null) {
      return cartData.grandTotal;
    }
    return calculateSubtotal() + calculateTax();
  };

  const sgstRateLabel = uniqueGstRateLabel(
    [...(cartData?.items ?? []), ...cartItems.map((item) => item.inventoryItem)],
    'sgst',
  );
  const cgstRateLabel = uniqueGstRateLabel(
    [...(cartData?.items ?? []), ...cartItems.map((item) => item.inventoryItem)],
    'cgst',
  );

  const handleProcessPayment = async () => {
    if (isEstimateMode) {
      notifyError('Convert the estimate to an invoice before taking payment');
      return;
    }
    if (cartBillingMode === 'BASIC') {
      notifyError(
        'BASIC / estimate-only stock cannot be invoiced here. Use Sell Estimate (lock + print).',
      );
      return;
    }
    if (cartItems.length === 0 && menuCartLines.length === 0) {
      notifyError('Cart is empty');
      return;
    }
    if (table) {
      await payTableBill(table);
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      let purchaseId = activePurchaseId ?? cartData?.purchaseId ?? null;
      if (!purchaseId) {
        purchaseId = await ensureActiveQuotationId();
        if (!purchaseId) {
          return;
        }
      }

      // Step 1: Call upsert API with only customer info (no items)
      const upsertPayload = {
        businessType: cartBusinessType,
        purchaseId,
        items: [], // Empty items array - only updating customer info
        ...(customerName && { customerName }),
        ...(customerAddress && { customerAddress }),
        ...(customerPhone && { customerPhone: customerPhone.trim() }),
        ...(customerEmail && { customerEmail: customerEmail.trim() }),
        ...(customerId.trim() && { customerId: customerId.trim() }),
        ...(customerGstin.trim() && { customerGstin: customerGstin.trim() }),
        ...(customerDlNo.trim() && { customerDlNo: customerDlNo.trim() }),
        ...(customerPan.trim() && { customerPan: customerPan.trim() }),
        ...(customerPartyType && { customerPartyType }),
      };

      const upsertResponse = await cartApi.add(upsertPayload);

      // Get purchaseId from upsert response or resolved id
      const finalPurchaseId = upsertResponse.purchaseId || purchaseId;

      if (!finalPurchaseId) {
        throw new Error('Purchase ID not found');
      }

      // Cafe counter: the same one-tap pay sheet as a table; it moves the bill to PENDING itself.
      const counterPay = isCafeSell ? counterPayRef.current : null;
      if (counterPay) {
        counterPay.pay(finalPurchaseId);
        return;
      }

      // Step 2: Call update status API with PENDING status and CASH payment method
      const statusPayload = {
        purchaseId: finalPurchaseId,
        status: 'PENDING',
        paymentMethod: 'CASH',
      };

      await cartApi.updateStatus(statusPayload);

      // Pass purchaseId so checkout loads THIS quotation (not legacy active cart)
      navigate(`/dashboard/checkout?purchaseId=${encodeURIComponent(finalPurchaseId)}`, {
        state: { purchaseId: finalPurchaseId },
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to process payment';
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  const estimateState = cartData?.estimateState ?? null;
  const isEstimateEditable = !isEstimateMode || estimateState === 'OPEN';
  const isEstimatePrintable =
    isEstimateMode && (estimateState === 'LOCKED' || estimateState === 'CONVERTED');
  const isEstimateConvertible =
    isEstimateMode &&
    (estimateState === 'OPEN' || estimateState === 'LOCKED') &&
    cartBillingMode === 'REGULAR';

  const handleLockEstimate = async () => {
    const estimateId = activePurchaseId ?? cartData?.purchaseId;
    if (!estimateId) {
      notifyError('No estimate to lock');
      return;
    }
    if (cartItems.length === 0 && menuCartLines.length === 0) {
      notifyError('Add items before locking');
      return;
    }
    setIsLockingEstimate(true);
    try {
      await syncCustomerToQuotation();
      const locked = await estimatesApi.lock(estimateId);
      applyCartToState(locked, cartItems);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to lock estimate');
    } finally {
      setIsLockingEstimate(false);
    }
  };

  const handleConvertEstimate = async () => {
    const estimateId = activePurchaseId ?? cartData?.purchaseId;
    if (!estimateId) {
      notifyError('No estimate to convert');
      return;
    }
    if (cartItems.length === 0 && menuCartLines.length === 0) {
      notifyError('Add items before converting');
      return;
    }
    if (cartBillingMode === 'BASIC') {
      notifyError('BASIC / estimate-only stock cannot convert to invoice. Lock and print instead.');
      return;
    }
    setIsConvertingEstimate(true);
    try {
      await syncCustomerToQuotation();
      const result = await estimatesApi.convert(estimateId);
      navigate(`/dashboard/scan-sell?purchaseId=${encodeURIComponent(result.salePurchaseId)}`);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to convert estimate');
    } finally {
      setIsConvertingEstimate(false);
    }
  };

  const menuCartLines = useMemo(
    () => (cartData?.items ?? []).filter((line) => isMenuLine(line)),
    [cartData],
  );

  const cartSellableRefs = useMemo(
    () => [
      ...cartItems.map((item) => inventorySellableRef(item.inventoryItem.id)),
      ...menuCartLines
        .map((line) => lineSellableRef(line))
        .filter((ref): ref is string => Boolean(ref)),
    ],
    [cartItems, menuCartLines],
  );

  const { data: customerProductHistory, loading: customerProductHistoryLoading } =
    useCustomerProductHistory({
      customerId,
      customerPhone,
      sellableRefs: cartSellableRefs,
      excludePurchaseId: cartData?.purchaseId,
      enabled: cartItems.length > 0 || menuCartLines.length > 0,
    });

  const cafeOrderItemCount = useMemo(
    () =>
      menuCartLines.reduce((sum, line) => sum + line.quantity, 0) +
      cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [menuCartLines, cartItems],
  );

  const customerBalanceTag = selectedCustomer?.customerId ? (
    <CustomerBalanceTag
      key={selectedCustomer.customerId}
      customerId={selectedCustomer.customerId}
      customerName={selectedCustomer.name}
      showPurchases={isCafeSell}
      oldBalance={table !== null}
    />
  ) : null;

  const renderCafeOrderLines = () => {
    if (isLoadingCart && inPanel) {
      // The bill is being read: lines in the shape of the order, so nothing jumps when it lands.
      return (
        <Stack gap="md" aria-label="Loading order" role="status">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} height="4.75rem" />
          ))}
        </Stack>
      );
    }
    if (isLoadingCart) {
      return (
        <Text color="secondary" className={cafeOrderEmptyStyle}>
          Loading order…
        </Text>
      );
    }
    if (menuCartLines.length === 0 && cartItems.length === 0) {
      return <EmptyState title={addsLocked ?? 'Tap menu or stock items to start an order'} />;
    }
    return (
      <>
        {menuCartLines.map((line, index) => (
          <ScanSellMenuCartLine
            key={line.lineRef ?? `${lineSellableRef(line) ?? line.name}-${index}`}
            line={line}
            disabled={isUpdatingCart}
            customerProductHistory={customerProductHistory}
            customerProductHistoryLoading={customerProductHistoryLoading}
            onChangeQty={(ref, delta) => applyMenuCartDelta(ref, delta, line.lineRef)}
            onSetQuantity={(_, newQty) => handleMenuSetQuantity(line, newQty)}
            onRemove={() => handleMenuRemove(line)}
            onSetNote={(note) => handleMenuNote(line, note)}
          />
        ))}
        {cartItems.map((cartItem, index) => {
          const lotId = cartItem.inventoryItem.id;
          // A merged bill can hold one lot on two lines.
          const repeated = cartItems.findIndex((i) => i.inventoryItem.id === lotId) !== index;
          const lineTotal = cartItem.price * cartItem.quantity;
          const unitLabel = `${cartItem.quantity} ${cartItem.unit}`;
          return (
            <ScanSellCafeStockLine
              key={repeated ? `${lotId}-${index}` : lotId}
              name={cartItem.inventoryItem.name || 'Product'}
              unitLabel={unitLabel}
              price={cartItem.price}
              quantity={cartItem.quantity}
              lineTotal={lineTotal}
              marginNote={
                !hidePurchaseDetailsInSell ? (
                  <CartLineMargin
                    figures={cartLineMarginById.get(cartItem.inventoryItem.id) ?? null}
                  />
                ) : null
              }
              disabled={isUpdatingCart}
              onChangeQty={(delta) => {
                void handleUpdateQuantity(cartItem.inventoryItem.id, delta, false, cartItem);
              }}
              onSetQuantity={async (newQty) => {
                const delta = newQty - cartItem.quantity;
                if (delta !== 0) {
                  await handleUpdateQuantity(cartItem.inventoryItem.id, delta, false, cartItem);
                }
              }}
              onRemove={() => void handleRemoveItem(cartItem.inventoryItem.id, cartItem)}
            />
          );
        })}
      </>
    );
  };

  const activeQuotation = quotations.find(
    (q) => q.purchaseId === (activePurchaseId ?? cartData?.purchaseId),
  );
  const counterBillLabel = activeQuotation?.tokenNo?.trim()
    ? `Token ${activeQuotation.tokenNo.trim()}`
    : 'Counter';

  // The one main button of a table's Sell (C1); null on plain Sell, which keeps its own buttons (C8).
  const mainAction = tableMainAction(table !== null, cartData, table?.payFirst === true);
  const mainActionBusy = isUpdatingCart || isLoadingCart || tableActionRunning || kitchenBusy;
  const runMainAction = () => {
    if (!table || !mainAction || mainActionBusy) return;
    if (mainAction.kind === 'send') sellControlsRef.current?.send();
    else if (mainAction.kind === 'pay') void openTablePaySheet(table);
    else if (mainAction.kind === 'close') void payTableBill(table);
  };
  /** Clear cart on a table sits in the header's menu and asks first (C4). */
  const canClearTable =
    table !== null && billClosed === null && (cartItems.length > 0 || menuCartLines.length > 0);

  /**
   * Totals and the pay buttons. One element, placed by CSS: under the order on a wide screen,
   * pinned to the bottom of the screen on a narrow one, where the order may be on the other tab.
   */
  const renderCafeCheckoutBar = () => (
    <Box className={cafeCheckoutBarStyle} data-guide={CAFE_SELL_MARKS.checkout}>
      <Stack gap="xs" className={cafeCheckoutTotalsStyle}>
        {isLoadingCart ? (
          <Text color="secondary">Loading…</Text>
        ) : (
          <>
            <Stack gap="xs" className={cafeCheckoutMinorStyle}>
              <SummaryRow label="Subtotal" value={`₹${calculateSubtotal().toFixed(2)}`} />
              {((cartData?.taxTotal ?? 0) !== 0 ||
                (cartData?.sgstAmount ?? 0) !== 0 ||
                (cartData?.cgstAmount ?? 0) !== 0) && (
                <SummaryRow label="Tax" value={`₹${calculateTax().toFixed(2)}`} />
              )}
            </Stack>
            <Inline
              justify="between"
              align="center"
              width="full"
              className={cafeCheckoutTotalRowStyle}
            >
              <Text weight="bold">Total</Text>
              <Text weight="bold" className={cafeCheckoutTotalValueStyle}>
                ₹{calculateTotal().toFixed(2)}
              </Text>
            </Inline>
          </>
        )}
      </Stack>
      {mainAction ? (
        <>
          <Box className={cafeCheckoutActionsStyle}>
            {/* The cafe's sell action draws its Take away tick here (C7); it is about the round
                being sent, so it steps aside once the button pays. */}
            <Box
              ref={setSellOptionsHost}
              className={productChrome.cafeCheckoutOptions}
              hidden={
                (mainAction.kind === 'pay' && !mainAction.sends) || mainAction.kind === 'close'
              }
            />
            {/* Any time: Pay and KOT on one row; the pay sheet sends the new items first. */}
            {table?.payAny && mainAction.kind === 'send' && calculateTotal() > 0 ? (
              <Box className={productChrome.cafeCheckoutPair}>
                <Button
                  type="button"
                  variant="outline"
                  className={cafeCheckoutPayBtnStyle}
                  onClick={() => table && void openTablePaySheet(table)}
                  disabled={mainActionBusy}
                >
                  {`Pay ₹${calculateTotal().toFixed(2).replace(/\.00$/, '')}`}
                </Button>
                <Button
                  type="button"
                  variant="solid"
                  className={cafeCheckoutPayBtnStyle}
                  onClick={runMainAction}
                  disabled={mainActionBusy}
                >
                  {kitchenBusy ? 'Sending…' : isSavingCart ? 'Updating…' : mainAction.label}
                </Button>
              </Box>
            ) : (
              <Button
                type="button"
                variant="solid"
                className={cafeCheckoutPayBtnStyle}
                onClick={runMainAction}
                disabled={mainAction.kind === 'add' || mainActionBusy}
              >
                {kitchenBusy ? 'Sending…' : isSavingCart ? 'Updating…' : mainAction.label}
              </Button>
            )}
          </Box>
          {mainAction.caption ? (
            <Text variant="caption" color="secondary" className={productChrome.cafeCheckoutCaption}>
              {mainAction.caption}
            </Text>
          ) : null}
        </>
      ) : (
        <Box className={cafeCheckoutActionsStyle}>
          <Button
            type="button"
            variant="outline"
            className={shellChrome.nowrap}
            onClick={() => void handleClearCart()}
            disabled={isUpdatingCart || isLoadingCart || !isEstimateEditable}
          >
            Clear Cart
          </Button>
          {isEstimateMode ? (
            <>
              {estimateState === 'OPEN' ? (
                <Button
                  type="button"
                  variant="solid"
                  className={cafeCheckoutPayBtnStyle}
                  onClick={() => void handleLockEstimate()}
                  data-guide={CAFE_ESTIMATE_MARKS.lock}
                  disabled={
                    !activePurchaseId ||
                    (cartItems.length === 0 && menuCartLines.length === 0) ||
                    isLockingEstimate ||
                    isUpdatingCart ||
                    isLoadingCart
                  }
                >
                  {isLockingEstimate ? 'Locking…' : 'Lock estimate'}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                className={shellChrome.nowrap}
                disabled={
                  !isEstimatePrintable ||
                  !activePurchaseId ||
                  (cartItems.length === 0 && menuCartLines.length === 0) ||
                  isUpdatingCart ||
                  isLoadingCart
                }
                onClick={() => setPrintEstimateOpen(true)}
                data-guide={CAFE_ESTIMATE_MARKS.print}
              >
                Print
              </Button>
              {isEstimateConvertible ? (
                <Button
                  type="button"
                  variant="solid"
                  className={cafeCheckoutPayBtnStyle}
                  onClick={() => void handleConvertEstimate()}
                  data-guide={CAFE_ESTIMATE_MARKS.convert}
                  disabled={
                    (cartItems.length === 0 && menuCartLines.length === 0) ||
                    isConvertingEstimate ||
                    isUpdatingCart ||
                    isLoadingCart
                  }
                >
                  {isConvertingEstimate ? 'Converting…' : 'Convert to invoice'}
                </Button>
              ) : null}
            </>
          ) : (
            <Button
              type="button"
              variant="solid"
              className={cafeCheckoutPayBtnStyle}
              onClick={() => void handleProcessPayment()}
              disabled={
                (cartItems.length === 0 && menuCartLines.length === 0) ||
                isProcessing ||
                isUpdatingCart ||
                isLoadingCart ||
                cartBillingMode === 'BASIC'
              }
            >
              {isProcessing ? 'Processing…' : isSavingCart ? 'Updating…' : 'Process Payment'}
            </Button>
          )}
        </Box>
      )}
    </Box>
  );

  // The counter's keys (spec keyboard-first-counter R2.4). Desktop key first, browser key second
  // where a browser keeps the F-key for itself; the shell shows whichever is in use.
  const focusLineInput = (kind: 'qty' | 'price') => {
    const id = activeLineId ?? cartItems[cartItems.length - 1]?.inventoryItem.id;
    if (!id) return;
    const el = document.getElementById(`${kind}-${id}`) as HTMLInputElement | null;
    if (!el) return;
    setActiveLineId(id);
    el.focus();
    el.select();
  };
  const toggleCustomerSection = () => {
    setCustomerSectionOpen((open) => {
      if (!open) {
        requestAnimationFrame(() => {
          const first = document.querySelector<HTMLInputElement>(
            '[data-scan-sell-customer] input:not([disabled])',
          );
          first?.focus();
        });
      } else {
        focusScanBox();
      }
      return !open;
    });
  };
  const pageShortcuts = useMemo<PageShortcut[]>(
    () => [
      // It opens a bill without a table; a table's header has its own New bill.
      ...(table
        ? []
        : [
            {
              id: 'scan-sell.new',
              label: 'New bill',
              desktop: 'F2',
              browser: 'Alt+N',
              allowInInputs: true,
              run: () => void handleNewQuotation(),
            },
          ]),
      {
        id: 'scan-sell.customer',
        label: 'Customer',
        desktop: 'F4',
        browser: 'Alt+C',
        allowInInputs: true,
        run: toggleCustomerSection,
      },
      {
        id: 'scan-sell.price',
        label: 'Price',
        desktop: 'F6',
        browser: 'Alt+R',
        allowInInputs: true,
        run: () => focusLineInput('price'),
      },
      {
        id: 'scan-sell.qty',
        label: 'Qty',
        desktop: 'F7',
        browser: 'Alt+Q',
        allowInInputs: true,
        run: () => focusLineInput('qty'),
      },
      {
        id: 'scan-sell.payment',
        // On a table the key is the main button's, and the hint reads as the button does (C9).
        label: mainAction ? mainAction.label : 'Payment',
        desktop: 'F8',
        browser: 'Alt+P',
        allowInInputs: true,
        run: () => (mainAction ? runMainAction() : void handleProcessPayment()),
      },
      {
        id: 'scan-sell.clear',
        label: 'Clear cart',
        desktop: 'F9',
        browser: 'Alt+X',
        allowInInputs: true,
        run: () => {
          if (!table) void handleClearCart();
          else if (canClearTable && !mainActionBusy) setConfirmingClear(true);
        },
      },
      {
        id: 'scan-sell.scan',
        // In the order panel the hint says what the next Esc does (E5).
        label: !inPanel
          ? 'Scan box'
          : !showSearchDropdown && searchQuery === '' && !customerSectionOpen
          ? 'Tables'
          : 'Clear',
        desktop: 'Esc',
        allowInInputs: true,
        run: () => {
          // In the order panel Esc works on Sell while it has something to do there, then
          // closes the panel (E5). A dialog, a menu or an option list takes its own Esc first.
          const idle = !showSearchDropdown && searchQuery === '' && !customerSectionOpen;
          if (showSearchDropdown) setShowSearchDropdown(false);
          if (inPanel && table) {
            if (idle) {
              void handleDineIn(table);
              return;
            }
            // One thing per press: the search first, then the open customer block.
            if (searchQuery !== '' || showSearchDropdown) setSearchQuery('');
            else setCustomerSectionOpen(false);
          }
          focusScanBox();
        },
      },
    ],
    // Handlers close over the latest state through the component scope on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      showSearchDropdown,
      activeLineId,
      cartItems,
      mainAction?.label,
      canClearTable,
      mainActionBusy,
      inPanel,
      searchQuery,
      customerSectionOpen,
    ],
  );
  const pageKeys = usePageShortcuts(pageShortcuts, { layer: inPanel });

  // First-visit tours (spec guided-tour): Scan & Sell, the cafe layout, and the estimate
  // workspace in either layout each have their own. None starts by itself over an order in
  // progress or a half-typed search, and all hand the cursor back to the search box. The cafe
  // tours show the menu or the order side first (they take turns on a phone) and put it back.
  const showCafePane = (pane: 'menu' | 'order') => {
    if (paneBeforeTour.current === null) paneBeforeTour.current = cafePane;
    setCafePane(pane);
  };
  const cafeTour = {
    ready: layoutKnown && !isLoadingCart && !isLoadingCatalog && sellCatalog !== null,
    canAutoStart: () => cafeOrderItemCount === 0 && searchQuery.trim() === '',
    returnFocusTo: () => scanInputRef.current,
    onClose: () => {
      if (paneBeforeTour.current !== null) setCafePane(paneBeforeTour.current);
      paneBeforeTour.current = null;
    },
  };
  const medicalTour = {
    ready: layoutKnown && !isLoadingCart,
    canAutoStart: () => cartItems.length === 0 && searchQuery.trim() === '',
    returnFocusTo: () => scanInputRef.current,
  };
  usePageGuide(
    isCafeSell
      ? isEstimateMode
        ? {
            id: CAFE_ESTIMATE_GUIDE_ID,
            steps: cafeEstimateGuideSteps({ showPane: showCafePane }),
            ...cafeTour,
          }
        : {
            id: CAFE_SELL_GUIDE_ID,
            steps: cafeSellGuideSteps({ showPane: showCafePane, onTable: table !== null }),
            ...cafeTour,
          }
      : isEstimateMode
      ? { id: ESTIMATE_WORKSPACE_GUIDE_ID, steps: ESTIMATE_WORKSPACE_GUIDE_STEPS, ...medicalTour }
      : { id: SCAN_SELL_GUIDE_ID, steps: SCAN_SELL_GUIDE_STEPS, ...medicalTour },
  );

  // Opening the page, or coming back to it (from Checkout), puts the cursor in the scan box; a
  // table's new bill entering the address is still the same visit.
  const opening = table ? visit : location.key;
  useEffect(() => {
    if (isLoadingCart) return;
    focusScanBox();
  }, [isLoadingCart, opening, focusScanBox]);

  return (
    <Stack
      gap="md"
      maxWidth={isCafeSell ? undefined : 'xl'}
      mx={isCafeSell ? undefined : 'auto'}
      className={cn(
        isCafeSell ? scanSellCafePageShell : scanSellPageShell,
        inPanel && scanSellCafePanelShell,
      )}
    >
      <PendingCustomerSellFlow sellPath={location.pathname} />
      {table ? (
        <TableSellHeader
          table={table}
          canAddBill={
            table.multiple &&
            activePurchaseId !== null &&
            billClosed === null &&
            !(inPanel && host?.guestTabs)
          }
          moreItems={inPanel ? host?.moreItems : undefined}
          extra={inPanel ? host?.headerExtra : undefined}
          canCancel={activePurchaseId !== null && billClosed === null}
          canClear={canClearTable}
          inPanel={inPanel}
          onDineIn={() => void handleDineIn(table)}
          onNewBill={() => void handleNewTableBill(table)}
          onCancelBill={() => void handleCancelTableBill()}
          onClearCart={() => setConfirmingClear(true)}
          busy={tableActionRunning || kitchenBusy}
        />
      ) : null}
      {inPanel && host?.guestTabs ? host.guestTabs : null}
      {billClosed ? <Alert variant="danger">{billClosed}</Alert> : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}

      {/* The panel's header is the table's; the page title row would only take height. */}
      {inPanel ? null : (
        <PageHeader
          description={
            isEstimateMode
              ? 'Lock to print. Convert REGULAR estimates to invoice anytime; BASIC stock is lock + print only.'
              : isCafeSell
              ? // The empty order already says "Tap menu or stock items to start an order"; a second
                // line saying it again only takes height from the menu.
                undefined
              : 'Speed up sales with barcode scanning'
          }
          actions={
            <>
              {isEstimateMode ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(ESTIMATES_LIST_PATH)}
                  data-guide={ESTIMATE_WORKSPACE_MARKS.all}
                >
                  All estimates
                </Button>
              ) : null}
              <EntryLayoutSwitch />
            </>
          }
        />
      )}

      {isEstimateMode && cartData?.estimateNo ? (
        <Inline gap="sm" align="center" flexWrap data-guide={ESTIMATE_WORKSPACE_MARKS.status}>
          <Badge variant="info">{cartData.estimateNo}</Badge>
          {cartData.estimateState === 'CONVERTED' ? (
            <Badge variant="neutral">Converted — reprint only</Badge>
          ) : cartData.estimateState === 'LOCKED' ? (
            <Badge variant="info">Locked — printable</Badge>
          ) : (
            <Text variant="caption" color="secondary">
              Lock to print. REGULAR stock can convert to invoice anytime; BASIC / estimate-only
              stock finalizes with lock + print only.
            </Text>
          )}
        </Inline>
      ) : null}

      {isLoadingCart && !inPanel ? (
        <CenteredLoader label="Loading…" />
      ) : (
        <>
          {!isEstimateMode && !table ? (
            <Box data-guide={SCAN_SELL_MARKS.bills}>
              <ScanSellQuotationStack
                quotations={quotations}
                activePurchaseId={activePurchaseId}
                disabled={isUpdatingCart || isLoadingCart}
                onSelect={handleSelectQuotation}
                onNew={handleNewQuotation}
                onCancel={handleCancelQuotation}
              />
            </Box>
          ) : null}

          {isCafeSell ? (
            <>
              {/* `data-pane` only matters on a narrow screen, where menu and order take turns. */}
              <Box className={cafeSellWorkspaceStyle} data-pane={cafePane}>
                <Box className={cafePaneBarStyle} data-guide={CAFE_SELL_MARKS.panes}>
                  <SegmentedControl
                    aria-label="Show the menu or the order"
                    value={cafePane}
                    onChange={setCafePane}
                    options={[
                      { value: 'menu', label: 'Menu' },
                      { value: 'order', label: `Order · ${cafeOrderItemCount}` },
                    ]}
                  />
                </Box>
                <Box display="flex" className={cafePickerColumnStyle}>
                  <Stack
                    gap="none"
                    bg="elevated"
                    border
                    rounded="lg"
                    className={cafePickerSectionStyle}
                  >
                    <ProductSearchBlock
                      searchQuery={searchQuery}
                      setSearchQuery={setSearchQuery}
                      isSearching={isSearching}
                      isLoadingMore={isLoadingMore}
                      showSearchDropdown={showSearchDropdown}
                      searchResults={searchResults}
                      searchTotalItems={searchTotalItems}
                      hasMoreResults={hasMoreSearchResults}
                      onSearch={() => handleSearchSubmit()}
                      onLoadMore={handleLoadMoreSearch}
                      companies={searchCompanies}
                      selectedCompany={selectedCompany}
                      onSelectCompany={handleSelectCompany}
                      placeholder="Filter menu, or search more products…"
                      onAddToCart={handleAddToCart}
                      inputRef={scanInputRef}
                      highlightIndex={highlightIndex}
                      onHighlightMove={moveHighlight}
                      onEscape={closeSearchList}
                      rowClassName={searchRowCafeStyle}
                      searchWrapperRef={searchWrapperRef}
                      cardLayoutFor={scanSellCardLayoutFor}
                      cardVisibility={scanSellCardVisibility}
                      addDisabled={(item) =>
                        Boolean(addsLocked) ||
                        getShopAvailableBaseCount(item) <= 0 ||
                        (item.sellingPrice ?? item.priceToRetail) == null ||
                        isUpdatingCart
                      }
                    />
                    <Box className={cafeCatalogHostStyle} data-guide={CAFE_SELL_MARKS.menu}>
                      <CafeSellCatalogPanel
                        catalog={sellCatalog}
                        // The panel shows the menu it has while a fresher one is read.
                        loading={isLoadingCatalog && !(inPanel && sellCatalog !== null)}
                        disabled={isUpdatingCart || isLoadingCart || Boolean(addsLocked)}
                        filterQuery={searchQuery}
                        onAddMenuItem={(item, rate, picks) =>
                          void handleAddMenuItem(item, rate, picks)
                        }
                        onAddDirectStock={handleAddDirectStock}
                      />
                    </Box>
                  </Stack>
                </Box>

                <Box as="aside" className={cafeOrderColumnStyle}>
                  {/* Dine In's own block: the guest's phone orders (cafe-dine-in-ux H2). */}
                  {inPanel && host?.orderTop ? host.orderTop : null}
                  <CustomerSectionBlock
                    idPrefix="cafe"
                    customerSectionOpen={customerSectionOpen}
                    setCustomerSectionOpen={setCustomerSectionOpen}
                    selectedCustomer={selectedCustomer}
                    summaryLabel={customerSectionSummary(customerName, customerPhone)}
                    walkInName={customerName}
                    onWalkInNameChange={setCustomerName}
                    onSelectCustomer={handleSelectCustomer}
                    onClearCustomer={handleClearCustomer}
                    disabled={isUpdatingCart || isLoadingCart}
                    balanceTag={customerBalanceTag}
                  />

                  <Card className={cafeOrderPanelStyle} data-guide={CAFE_SELL_MARKS.order}>
                    <CardBody className={cafeOrderPanelBodyStyle}>
                      <Inline
                        justify="between"
                        align="center"
                        width="full"
                        className={cafeOrderHeaderStyle}
                      >
                        <Text as="h3" className={cafeOrderHeaderTitleStyle}>
                          Current order
                        </Text>
                        {/* The panel does not say "0 items" while the bill is still read. */}
                        {isLoadingCart && inPanel ? null : (
                          <Badge variant="neutral">
                            {cafeOrderItemCount} item
                            {cafeOrderItemCount === 1 ? '' : 's'}
                          </Badge>
                        )}
                      </Inline>
                      {/* Dine In's panel says where the guest's food is (cafe-dine-in-ux F-R4). */}
                      {inPanel && host?.orderStatus ? host.orderStatus : null}
                      <Stack gap="md" className={cafeOrderListStyle}>
                        {renderCafeOrderLines()}
                      </Stack>
                    </CardBody>
                  </Card>

                  {/* Vertical-contributed sell actions (cafe: Print KOT). Sits with the
                        order it punches rather than in the checkout bar, which has no room
                        for the ticket strip. Estimates are not orders, so they get none. */}
                  {!isEstimateMode ? (
                    <Box data-guide={CAFE_SELL_MARKS.kot}>
                      <VerticalSellActions
                        purchaseId={activePurchaseId ?? cartData?.purchaseId ?? null}
                        disabled={isUpdatingCart || isLoadingCart}
                        flushSaves={table ? () => flushTableSaves(table) : undefined}
                        cancellationOnly={unsentCancellationOnly(cartData?.items ?? [])}
                        newLineCount={cartData ? unsentLineCount(cartData.items ?? []) : undefined}
                        onSent={handleKitchenSent}
                        counter={
                          isCafeSell && !table
                            ? {
                                controls: counterPayRef,
                                label: counterBillLabel,
                                onPaid: handleCounterPaid,
                              }
                            : undefined
                        }
                        table={
                          table
                            ? {
                                ...table,
                                customerName: customerName.trim(),
                                controls: sellControlsRef,
                                optionsHost: sellOptionsHost,
                                onBusyChange: setKitchenBusy,
                                onStay: () => setCafePane('order'),
                                // Settled: a late save must not reach this bill, and no alert is due.
                                onPaid: () => {
                                  billClosedRef.current = BILL_CLOSED;
                                },
                                onDone: leaveTable,
                              }
                            : undefined
                        }
                      />
                    </Box>
                  ) : null}

                  {/* Same figures as the Margins block below, in the cafe layout —
                        hidden by `~` too, or the numbers would just leak here instead. */}
                  {!hidePurchaseDetailsInSell &&
                    cartData &&
                    (cartData.totalCost != null ||
                      cartData.revenueAfterTax != null ||
                      cartData.totalProfit != null ||
                      cartData.marginPercent != null) && (
                      <Stack
                        gap="xs"
                        padding="md"
                        border
                        rounded="md"
                        bg="surface"
                        className={cafeAnalyticsStyle}
                      >
                        <SummaryRow
                          label="Total Cost"
                          value={`₹${(cartData.totalCost ?? 0).toFixed(2)}`}
                        />
                        {cartData.revenueAfterTax != null && (
                          <SummaryRow
                            label="Revenue (after tax)"
                            value={`₹${cartData.revenueAfterTax.toFixed(2)}`}
                          />
                        )}
                        {cartData.totalProfit != null && (
                          <SummaryRow
                            label="Profit"
                            value={`₹${cartData.totalProfit.toFixed(2)}`}
                          />
                        )}
                        {cartData.marginPercent != null && (
                          <SummaryRow
                            label="Margin"
                            value={`${cartData.marginPercent.toFixed(1)}%`}
                          />
                        )}
                      </Stack>
                    )}
                </Box>
                {renderCafeCheckoutBar()}
              </Box>
            </>
          ) : (
            <AsideLayout
              main={
                <Box display="flex" flex="1" minWidth="0">
                  <Stack
                    gap="md"
                    bg="elevated"
                    border
                    rounded="lg"
                    padding="lg"
                    className={cartSectionStyle}
                  >
                    <ProductSearchBlock
                      searchQuery={searchQuery}
                      setSearchQuery={setSearchQuery}
                      isSearching={isSearching}
                      isLoadingMore={isLoadingMore}
                      showSearchDropdown={showSearchDropdown}
                      searchResults={searchResults}
                      searchTotalItems={searchTotalItems}
                      hasMoreResults={hasMoreSearchResults}
                      onSearch={() => handleSearchSubmit()}
                      onLoadMore={handleLoadMoreSearch}
                      companies={searchCompanies}
                      selectedCompany={selectedCompany}
                      onSelectCompany={handleSelectCompany}
                      placeholder="Search products..."
                      autoFocus
                      trailingAction={
                        <PhoneScannerButton state={phoneScanner.state} onClick={openPhoneScanner} />
                      }
                      onAddToCart={handleAddToCart}
                      inputRef={scanInputRef}
                      highlightIndex={highlightIndex}
                      onHighlightMove={moveHighlight}
                      onEscape={closeSearchList}
                      searchWrapperRef={searchWrapperRef}
                      cardLayoutFor={scanSellCardLayoutFor}
                      cardVisibility={scanSellCardVisibility}
                      addDisabled={(item) =>
                        getShopAvailableBaseCount(item) <= 0 ||
                        (item.sellingPrice ?? item.priceToRetail) == null ||
                        isUpdatingCart
                      }
                    />

                    <Box className={cartSectionBodyStyle} data-guide={SCAN_SELL_MARKS.bill}>
                      {cartItems.length > 0 && !entryCards ? (
                        <Inline
                          gap="sm"
                          align="center"
                          mb="md"
                          flexShrink={0}
                          data-guide={SCAN_SELL_MARKS.view}
                        >
                          <ViewModeToggle
                            value={cartViewMode}
                            aria-label="Cart view mode"
                            onChange={(mode) => {
                              setCartViewMode(mode);
                              localStorage.setItem('scan-sell-view-mode', mode);
                            }}
                          />
                        </Inline>
                      ) : null}

                      <Box className={cartItemsStyle}>
                        {isLoadingCart ? (
                          <CenteredLoader label="Loading cart..." />
                        ) : cartItems.length === 0 ? (
                          <Box padding="lg">
                            <EmptyState title="Cart is empty" />
                          </Box>
                        ) : cartViewMode === 'grid' ? (
                          <DenseTable>
                            <DenseTableSurface>
                              <TableHead>
                                <DenseTableRow>
                                  <DenseTableHeaderCell>#</DenseTableHeaderCell>
                                  <DenseTableHeaderCell>Product</DenseTableHeaderCell>
                                  <DenseTableHeaderCell>Unit</DenseTableHeaderCell>
                                  <DenseTableHeaderCell>Qty</DenseTableHeaderCell>
                                  {!hidePurchaseDetailsInSell ? (
                                    <DenseTableHeaderCell>Margin</DenseTableHeaderCell>
                                  ) : null}
                                  <DenseTableHeaderCell>Price</DenseTableHeaderCell>
                                  <DenseTableHeaderCell>Disc</DenseTableHeaderCell>
                                  <DenseTableHeaderCell>Scheme</DenseTableHeaderCell>
                                  <DenseTableHeaderCell>Amount</DenseTableHeaderCell>
                                  {showLineTax ? (
                                    <DenseTableHeaderCell>Total</DenseTableHeaderCell>
                                  ) : null}
                                  <DenseTableHeaderCell
                                    aria-label="Actions"
                                    className={productChrome.rowActionsCell}
                                  />
                                </DenseTableRow>
                              </TableHead>
                              <TableBody>
                                {cartItems.map((cartItem, idx) => {
                                  const isPackOnlySale =
                                    cartItem.inventoryItem.sellUnitRule === 'PACK_ONLY';
                                  const isBaseUnitSelected =
                                    !isPackOnlySale &&
                                    ((cartItem.inventoryItem.baseUnit != null &&
                                      cartItem.unit === cartItem.inventoryItem.baseUnit) ||
                                      cartItem.availableUnits.some(
                                        (u) => u.baseUnit && u.unit === cartItem.unit,
                                      ));
                                  const quantityInputValue = isBaseUnitSelected
                                    ? cartItem.baseQuantity
                                    : cartItem.quantity;
                                  const lineTotal = cartLineNetAmount(
                                    cartItem,
                                    getEffectiveAdditionalDiscount(
                                      cartItem.inventoryItem.id,
                                      cartItem,
                                    ),
                                  );
                                  const lineTax =
                                    cartLineTaxById.get(cartItem.inventoryItem.id) ?? null;
                                  const formatPrice = (n: number) =>
                                    new Intl.NumberFormat('en-IN', {
                                      style: 'currency',
                                      currency: 'INR',
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    }).format(n);
                                  const pricingId =
                                    cartItem.inventoryItem.pricingId ??
                                    inventoryToPricingId[cartItem.inventoryItem.id];
                                  const pricing = pricingId ? pricingCache[pricingId] : undefined;
                                  const rateOpts = getRateOptions(cartItem.inventoryItem, pricing);
                                  const showRateDropdown =
                                    pricingId || cartItem.inventoryItem.id || rateOpts.length > 1;
                                  const isLoading =
                                    pricingLoading[pricingId ?? ''] ||
                                    pricingLoading[`inv:${cartItem.inventoryItem.id}`];
                                  const showHistorySubrow = shouldShowCustomerHistorySubrow(
                                    inventorySellableRef(cartItem.inventoryItem.id),
                                    customerProductHistory,
                                    customerProductHistoryLoading,
                                  );
                                  return (
                                    <Fragment key={cartItem.inventoryItem.id}>
                                      <DenseTableRow
                                        className={
                                          activeLineId === cartItem.inventoryItem.id
                                            ? cartLineActiveStyle
                                            : undefined
                                        }
                                      >
                                        <DenseTableCell>{idx + 1}</DenseTableCell>
                                        <DenseTableCell>
                                          <Stack gap="xs" align="start">
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              className={denseTableClassNames.productBtn}
                                              onClick={() => setDetailModalItem(cartItem)}
                                            >
                                              {cartItem.inventoryItem.name || '—'}
                                            </Button>
                                            {showRateDropdown ? (
                                              <RatePicker
                                                layout="grid"
                                                className={denseTableClassNames.rateSelect}
                                                options={rateOpts}
                                                value={selectedRateValue(
                                                  rateOpts,
                                                  cartItem.price,
                                                  appliedRateNames[cartItem.inventoryItem.id],
                                                  pickedRateNames[cartItem.inventoryItem.id],
                                                )}
                                                onPick={(value) =>
                                                  handleRatePick(
                                                    cartItem.inventoryItem.id,
                                                    rateOpts,
                                                    value,
                                                  )
                                                }
                                                onOpen={() =>
                                                  loadPricingOnDropdownClick(
                                                    cartItem.inventoryItem.pricingId ?? undefined,
                                                    cartItem.inventoryItem.id,
                                                  )
                                                }
                                                disabled={isUpdatingCart || isLoading}
                                                loading={isLoading}
                                              />
                                            ) : null}
                                          </Stack>
                                        </DenseTableCell>
                                        <DenseTableCell>
                                          <Select
                                            className={denseTableClassNames.select}
                                            value={cartItem.unit}
                                            onChange={(e) =>
                                              handleUnitChange(
                                                cartItem.inventoryItem.id,
                                                e.currentTarget.value,
                                              )
                                            }
                                            disabled={
                                              isUpdatingCart ||
                                              cartItem.inventoryItem.sellUnitRule === 'PACK_ONLY'
                                            }
                                            options={(cartItem.availableUnits.length > 0
                                              ? cartItem.availableUnits
                                              : [{ unit: cartItem.unit, baseUnit: false }]
                                            ).map((uo) => ({
                                              value: uo.unit,
                                              label: `${uo.unit}${uo.baseUnit ? ' (base)' : ''}`,
                                            }))}
                                          />
                                        </DenseTableCell>
                                        <DenseTableCell>
                                          <Box className={denseTableClassNames.cellInput}>
                                            <CartQuantityInput
                                              id={`qty-${cartItem.inventoryItem.id}`}
                                              value={quantityInputValue}
                                              disabled={isUpdatingCart}
                                              onEnterCommit={focusScanBox}
                                              onCommit={async (newQty) => {
                                                setActiveLineId(cartItem.inventoryItem.id);
                                                const delta = newQty - quantityInputValue;
                                                if (delta !== 0) {
                                                  await handleUpdateQuantity(
                                                    cartItem.inventoryItem.id,
                                                    delta,
                                                    isBaseUnitSelected,
                                                  );
                                                }
                                              }}
                                            />
                                          </Box>
                                        </DenseTableCell>
                                        {!hidePurchaseDetailsInSell ? (
                                          <DenseTableCell>
                                            <CartLineMargin
                                              compact
                                              figures={
                                                cartLineMarginById.get(cartItem.inventoryItem.id) ??
                                                null
                                              }
                                            />
                                          </DenseTableCell>
                                        ) : null}
                                        <DenseTableCell>
                                          <Box className={denseTableClassNames.priceCell}>
                                            <CartSellingPriceInput
                                              id={`price-${cartItem.inventoryItem.id}`}
                                              value={cartItem.price}
                                              onEnterCommit={focusScanBox}
                                              onCommit={(n) => {
                                                setActiveLineId(cartItem.inventoryItem.id);
                                                handleSellingPriceChange(
                                                  cartItem.inventoryItem.id,
                                                  n,
                                                );
                                              }}
                                              disabled={isUpdatingCart}
                                            />
                                          </Box>
                                        </DenseTableCell>
                                        <DenseTableCell>
                                          <Stack gap="xs">
                                            {!hidePurchaseDetailsInSell ? (
                                              <Text
                                                variant="caption"
                                                className={productChrome.microLabel}
                                              >
                                                {(() => {
                                                  const v = getPurchaseAdditionalDiscount(
                                                    cartItem.inventoryItem,
                                                  );
                                                  return v != null ? `${v}%` : '—';
                                                })()}
                                              </Text>
                                            ) : null}
                                            <Box className={productChrome.fontSemibold}>
                                              <CartAdditionalDiscountInput
                                                value={getEffectiveAdditionalDiscount(
                                                  cartItem.inventoryItem.id,
                                                  cartItem,
                                                )}
                                                onCommit={(n) =>
                                                  handleAdditionalDiscountChange(
                                                    cartItem.inventoryItem.id,
                                                    n,
                                                  )
                                                }
                                                disabled={isUpdatingCart}
                                              />
                                            </Box>
                                          </Stack>
                                        </DenseTableCell>
                                        <DenseTableCell>
                                          <Stack gap="xs">
                                            {!hidePurchaseDetailsInSell ? (
                                              <Text
                                                variant="caption"
                                                className={productChrome.microLabel}
                                              >
                                                {formatPurchaseSchemeLabel(cartItem.inventoryItem)}
                                              </Text>
                                            ) : null}
                                            <Box className={productChrome.fontSemibold}>
                                              <SchemeInput
                                                schemeType={cartItem.schemeType ?? null}
                                                payFor={cartItem.schemePayFor ?? null}
                                                free={cartItem.schemeFree ?? null}
                                                percentage={cartItem.schemePercentage ?? null}
                                                onCommitUnits={(pf, f) =>
                                                  handleSchemeChange(
                                                    cartItem.inventoryItem.id,
                                                    pf,
                                                    f,
                                                  )
                                                }
                                                onCommitPercentage={(p) =>
                                                  handleSchemePercentageChange(
                                                    cartItem.inventoryItem.id,
                                                    p,
                                                  )
                                                }
                                                disabled={isUpdatingCart}
                                              />
                                            </Box>
                                          </Stack>
                                        </DenseTableCell>
                                        <DenseTableCell>{formatPrice(lineTotal)}</DenseTableCell>
                                        {showLineTax ? (
                                          <DenseTableCell>
                                            {lineTax?.totalAmount != null ? (
                                              <Stack>
                                                <Text>{formatPrice(lineTax.totalAmount)}</Text>
                                                {lineTax.ratePercent > 0 ? (
                                                  <Text variant="caption" color="secondary">
                                                    incl. {formatGstRate(lineTax.ratePercent)}% GST
                                                  </Text>
                                                ) : null}
                                              </Stack>
                                            ) : (
                                              '—'
                                            )}
                                          </DenseTableCell>
                                        ) : null}
                                        <DenseTableCell className={productChrome.rowActionsCell}>
                                          <IconButton
                                            type="button"
                                            size="sm"
                                            className={productChrome.rowRemoveButton}
                                            onClick={() =>
                                              handleRemoveItem(cartItem.inventoryItem.id)
                                            }
                                            disabled={isUpdatingCart}
                                            label={`Remove ${
                                              cartItem.inventoryItem.name || 'item'
                                            }`}
                                            title="Remove"
                                          >
                                            <Icon icon={Trash2} size="sm" />
                                          </IconButton>
                                        </DenseTableCell>
                                      </DenseTableRow>
                                      {showHistorySubrow ? (
                                        <DenseTableRow className={productChrome.historySubrowTr}>
                                          <DenseTableCell
                                            colSpan={hidePurchaseDetailsInSell ? 9 : 10}
                                            className={productChrome.historySubrowCell}
                                          >
                                            <CustomerProductHistoryHint
                                              variant="subrow"
                                              sellableRef={inventorySellableRef(
                                                cartItem.inventoryItem.id,
                                              )}
                                              history={customerProductHistory}
                                              loading={customerProductHistoryLoading}
                                            />
                                          </DenseTableCell>
                                        </DenseTableRow>
                                      ) : null}
                                    </Fragment>
                                  );
                                })}
                              </TableBody>
                            </DenseTableSurface>
                          </DenseTable>
                        ) : (
                          cartItems.map((cartItem) =>
                            (() => {
                              const isBaseUnitSelected =
                                (cartItem.inventoryItem.baseUnit != null &&
                                  cartItem.unit === cartItem.inventoryItem.baseUnit) ||
                                cartItem.availableUnits.some(
                                  (unitOption) =>
                                    unitOption.baseUnit && unitOption.unit === cartItem.unit,
                                );
                              const quantityInputValue = isBaseUnitSelected
                                ? cartItem.baseQuantity
                                : cartItem.quantity;
                              return (
                                <Card
                                  key={cartItem.inventoryItem.id}
                                  className={cn(
                                    cartLineFlushStyle,
                                    activeLineId === cartItem.inventoryItem.id &&
                                      cartLineActiveStyle,
                                  )}
                                >
                                  <CardBody className={productChrome.cartLineBody}>
                                    <Stack gap="md" flex="1" minWidth="0">
                                      <Stack gap="xs">
                                        <Inline
                                          gap="sm"
                                          align="center"
                                          justify="between"
                                          width="full"
                                          flexWrap
                                        >
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            className={productChrome.cartLineName}
                                            onClick={() => setDetailModalItem(cartItem)}
                                            aria-label="View pricing details"
                                          >
                                            {cartItem.inventoryItem.name || 'Unnamed Product'}
                                          </Button>
                                          <Badge variant="info">
                                            {normalizeBillingMode(
                                              cartItem.inventoryItem.billingMode,
                                            )}
                                          </Badge>
                                        </Inline>
                                        {cartItem.inventoryItem.companyName ? (
                                          <Text variant="caption" color="secondary">
                                            {cartItem.inventoryItem.companyName}
                                          </Text>
                                        ) : null}
                                        <CustomerProductHistoryHint
                                          sellableRef={inventorySellableRef(
                                            cartItem.inventoryItem.id,
                                          )}
                                          history={customerProductHistory}
                                          loading={customerProductHistoryLoading}
                                        />
                                        <Inline gap="sm" align="center" flexWrap>
                                          <Text variant="caption" color="secondary">
                                            {formatCartPackagingMeta(cartItem)}
                                          </Text>
                                        </Inline>
                                        {cartItem.inventoryItem.maximumRetailPrice >
                                        cartItem.price ? (
                                          <Text variant="caption" color="success">
                                            {(
                                              ((cartItem.inventoryItem.maximumRetailPrice -
                                                cartItem.price) /
                                                cartItem.inventoryItem.maximumRetailPrice) *
                                              100
                                            ).toFixed(1)}
                                            % off MRP
                                          </Text>
                                        ) : null}
                                      </Stack>
                                      <Inline align="start" gap="lg" width="full" flexWrap>
                                        <Stack gap="md" className={itemEditFieldsStyle}>
                                          <FormField
                                            label="Price"
                                            id={`price-${cartItem.inventoryItem.id}`}
                                          >
                                            <Inline
                                              gap="sm"
                                              align="center"
                                              width="full"
                                              className={itemPriceBlockStyle}
                                            >
                                              <CartSellingPriceInput
                                                id={`price-${cartItem.inventoryItem.id}`}
                                                value={cartItem.price}
                                                onEnterCommit={focusScanBox}
                                                onCommit={(num) => {
                                                  setActiveLineId(cartItem.inventoryItem.id);
                                                  handleSellingPriceChange(
                                                    cartItem.inventoryItem.id,
                                                    num,
                                                  );
                                                }}
                                                disabled={isUpdatingCart}
                                              />
                                              <Text
                                                variant="caption"
                                                color="secondary"
                                                className={microLabelStyle}
                                              >
                                                per {cartItem.unit}
                                              </Text>
                                              {(() => {
                                                const pricingId =
                                                  cartItem.inventoryItem.pricingId ??
                                                  inventoryToPricingId[cartItem.inventoryItem.id];
                                                const pricing = pricingId
                                                  ? pricingCache[pricingId]
                                                  : undefined;
                                                const invId = cartItem.inventoryItem.id;
                                                const isLoading =
                                                  pricingLoading[pricingId ?? ''] ||
                                                  pricingLoading[`inv:${invId}`];
                                                const rateOpts = getRateOptions(
                                                  cartItem.inventoryItem,
                                                  pricing,
                                                );
                                                const showDropdown =
                                                  pricingId || invId || rateOpts.length > 1;
                                                if (!showDropdown) return null;
                                                return (
                                                  <RatePicker
                                                    layout="list"
                                                    className={itemRateSelectStyle}
                                                    options={rateOpts}
                                                    value={selectedRateValue(
                                                      rateOpts,
                                                      cartItem.price,
                                                      appliedRateNames[invId],
                                                      pickedRateNames[invId],
                                                    )}
                                                    onPick={(value) =>
                                                      handleRatePick(invId, rateOpts, value)
                                                    }
                                                    onOpen={() => {
                                                      loadPricingOnDropdownClick(
                                                        cartItem.inventoryItem.pricingId ??
                                                          undefined,
                                                        invId,
                                                      );
                                                    }}
                                                    disabled={isUpdatingCart || isLoading}
                                                    loading={isLoading}
                                                  />
                                                );
                                              })()}
                                            </Inline>
                                          </FormField>
                                          <Inline
                                            className={itemSaleRowInlineStyle}
                                            gap="md"
                                            align="start"
                                          >
                                            <FormField label="Disc">
                                              <Stack gap="xs">
                                                {!hidePurchaseDetailsInSell ? (
                                                  <Text
                                                    variant="caption"
                                                    className={productChrome.microLabel}
                                                  >
                                                    {(() => {
                                                      const v = getPurchaseAdditionalDiscount(
                                                        cartItem.inventoryItem,
                                                      );
                                                      return v != null ? `${v}%` : '—';
                                                    })()}
                                                  </Text>
                                                ) : null}
                                                <Box className={productChrome.fontSemibold}>
                                                  <CartAdditionalDiscountInput
                                                    value={getEffectiveAdditionalDiscount(
                                                      cartItem.inventoryItem.id,
                                                      cartItem,
                                                    )}
                                                    onCommit={(num) =>
                                                      handleAdditionalDiscountChange(
                                                        cartItem.inventoryItem.id,
                                                        num,
                                                      )
                                                    }
                                                    disabled={isUpdatingCart}
                                                  />
                                                </Box>
                                              </Stack>
                                            </FormField>

                                            <FormField label="Scheme">
                                              <Stack gap="xs">
                                                {!hidePurchaseDetailsInSell ? (
                                                  <Text
                                                    variant="caption"
                                                    className={productChrome.microLabel}
                                                  >
                                                    {formatPurchaseSchemeLabel(
                                                      cartItem.inventoryItem,
                                                    )}
                                                  </Text>
                                                ) : null}
                                                <Box className={productChrome.fontSemibold}>
                                                  <SchemeInput
                                                    schemeType={cartItem.schemeType ?? null}
                                                    payFor={cartItem.schemePayFor ?? null}
                                                    free={cartItem.schemeFree ?? null}
                                                    percentage={cartItem.schemePercentage ?? null}
                                                    onCommitUnits={(pf, f) =>
                                                      handleSchemeChange(
                                                        cartItem.inventoryItem.id,
                                                        pf,
                                                        f,
                                                      )
                                                    }
                                                    onCommitPercentage={(p) =>
                                                      handleSchemePercentageChange(
                                                        cartItem.inventoryItem.id,
                                                        p,
                                                      )
                                                    }
                                                    disabled={isUpdatingCart}
                                                  />
                                                </Box>
                                              </Stack>
                                            </FormField>

                                            <FormField label="Unit">
                                              <Select
                                                className={itemUnitSelectStyle}
                                                value={cartItem.unit}
                                                onChange={(e) =>
                                                  handleUnitChange(
                                                    cartItem.inventoryItem.id,
                                                    e.currentTarget.value,
                                                  )
                                                }
                                                disabled={isUpdatingCart}
                                                options={(cartItem.availableUnits.length > 0
                                                  ? cartItem.availableUnits
                                                  : [
                                                      {
                                                        unit: cartItem.unit,
                                                        baseUnit: false,
                                                      },
                                                    ]
                                                ).map((unitOption) => ({
                                                  value: unitOption.unit,
                                                  label: `${unitOption.unit}${
                                                    unitOption.baseUnit ? ' (base)' : ''
                                                  }`,
                                                }))}
                                              />
                                            </FormField>
                                          </Inline>
                                        </Stack>
                                        <Stack
                                          gap="sm"
                                          align="end"
                                          flexShrink={0}
                                          className={productChrome.mlAuto}
                                        >
                                          <Inline gap="sm" align="center">
                                            <CartQtyStepper
                                              inputId={`qty-${cartItem.inventoryItem.id}`}
                                              onEnterCommit={focusScanBox}
                                              value={quantityInputValue}
                                              disabled={isUpdatingCart}
                                              onDecrement={() =>
                                                handleUpdateQuantity(
                                                  cartItem.inventoryItem.id,
                                                  -1,
                                                  isBaseUnitSelected,
                                                )
                                              }
                                              onIncrement={() =>
                                                handleUpdateQuantity(
                                                  cartItem.inventoryItem.id,
                                                  1,
                                                  isBaseUnitSelected,
                                                )
                                              }
                                              onCommit={async (newQty) => {
                                                setActiveLineId(cartItem.inventoryItem.id);
                                                const delta = newQty - quantityInputValue;
                                                if (delta !== 0) {
                                                  await handleUpdateQuantity(
                                                    cartItem.inventoryItem.id,
                                                    delta,
                                                    isBaseUnitSelected,
                                                  );
                                                }
                                              }}
                                            />
                                            <IconButton
                                              type="button"
                                              size="sm"
                                              className={cn(
                                                surfaceChrome.flexShrink0,
                                                productChrome.rowRemoveButton,
                                              )}
                                              onClick={() =>
                                                handleRemoveItem(cartItem.inventoryItem.id)
                                              }
                                              disabled={isUpdatingCart}
                                              label={`Remove ${
                                                cartItem.inventoryItem.name || 'item'
                                              }`}
                                              title="Remove"
                                            >
                                              <Icon icon={Trash2} size="sm" />
                                            </IconButton>
                                          </Inline>
                                          <Text weight="semibold" className={lineTotalAmountStyle}>
                                            ₹
                                            {cartLineNetAmount(
                                              cartItem,
                                              getEffectiveAdditionalDiscount(
                                                cartItem.inventoryItem.id,
                                                cartItem,
                                              ),
                                            ).toFixed(2)}
                                          </Text>
                                          <CartLineTax
                                            tax={
                                              cartLineTaxById.get(cartItem.inventoryItem.id) ?? null
                                            }
                                          />
                                          {!hidePurchaseDetailsInSell ? (
                                            <CartLineMargin
                                              figures={
                                                cartLineMarginById.get(cartItem.inventoryItem.id) ??
                                                null
                                              }
                                            />
                                          ) : null}
                                        </Stack>
                                      </Inline>
                                    </Stack>
                                  </CardBody>
                                </Card>
                              );
                            })(),
                          )
                        )}
                      </Box>
                    </Box>
                  </Stack>
                </Box>
              }
              aside={
                <Stack
                  as="aside"
                  gap="md"
                  bg="elevated"
                  border
                  rounded="lg"
                  padding="lg"
                  className={productChrome.billingAside}
                >
                  <Box className={productChrome.billingAsideHeader}>
                    <Text as="h3" className={productChrome.billingAsideTitle}>
                      Bill summary
                    </Text>
                    <Text as="p" className={productChrome.billingAsideHint}>
                      Customer, totals, and checkout
                    </Text>
                  </Box>
                  <CustomerSectionBlock
                    idPrefix="sidebar"
                    customerSectionOpen={customerSectionOpen}
                    setCustomerSectionOpen={setCustomerSectionOpen}
                    selectedCustomer={selectedCustomer}
                    summaryLabel={customerSectionSummary(customerName, customerPhone)}
                    walkInName={customerName}
                    onWalkInNameChange={setCustomerName}
                    onSelectCustomer={handleSelectCustomer}
                    onClearCustomer={handleClearCustomer}
                    disabled={isUpdatingCart || isLoadingCart}
                    balanceTag={customerBalanceTag}
                  />

                  <Stack
                    gap="xs"
                    className={productChrome.sectionDivider}
                    data-guide={SCAN_SELL_MARKS.totals}
                  >
                    {isLoadingCart ? (
                      <CenteredLoader label="Loading..." />
                    ) : (
                      <>
                        <SummaryRow label="Billing Mode" value={cartBillingMode} />
                        <SummaryRow label="Subtotal" value={`₹${calculateSubtotal().toFixed(2)}`} />
                        {cartData &&
                          cartData.saleAdditionalDiscountTotal !== undefined &&
                          cartData.saleAdditionalDiscountTotal !== null &&
                          cartData.saleAdditionalDiscountTotal !== 0 && (
                            <SummaryRow
                              label={
                                cartData.saleAdditionalDiscountTotal > 0
                                  ? 'Additional Discount'
                                  : 'Additional (markup)'
                              }
                              value={
                                cartData.saleAdditionalDiscountTotal > 0
                                  ? `-₹${cartData.saleAdditionalDiscountTotal.toFixed(2)}`
                                  : `+₹${Math.abs(cartData.saleAdditionalDiscountTotal).toFixed(2)}`
                              }
                            />
                          )}
                        {cartData?.purchaseId ? (
                          <SaleChargesFields
                            key={cartData.purchaseId}
                            purchaseId={cartData.purchaseId}
                            bill={cartData}
                            onSaved={setCartData}
                            onError={notifyError}
                            disabled={isUpdatingCart}
                            stacked
                            estimate={cartData.documentType === 'ESTIMATE'}
                          />
                        ) : null}
                        {cartBillingMode === 'REGULAR' &&
                          ((cartData?.taxTotal ?? 0) !== 0 ||
                            (cartData?.sgstAmount ?? 0) !== 0 ||
                            (cartData?.cgstAmount ?? 0) !== 0) && (
                            <>
                              <SummaryRow
                                label={gstAmountRowLabel('SGST', sgstRateLabel)}
                                value={`₹${calculateSGST().toFixed(2)}`}
                              />
                              <SummaryRow
                                label={gstAmountRowLabel('CGST', cgstRateLabel)}
                                value={`₹${calculateCGST().toFixed(2)}`}
                              />
                            </>
                          )}
                        {((cartData?.taxTotal ?? 0) !== 0 ||
                          (cartData?.sgstAmount ?? 0) !== 0 ||
                          (cartData?.cgstAmount ?? 0) !== 0) && (
                          <SummaryRow
                            label={
                              (cartData?.chargesTax ?? 0) > 0
                                ? `Total Tax (incl. ₹${(cartData?.chargesTax ?? 0).toFixed(
                                    2,
                                  )} on charges)`
                                : 'Total Tax'
                            }
                            value={`₹${calculateTax().toFixed(2)}`}
                          />
                        )}
                        <SummaryRow label="Total" value={`₹${calculateTotal().toFixed(2)}`} total />
                      </>
                    )}
                  </Stack>
                  {/* Cost, profit and margin are purchase-side figures, so they hide behind
                      the same `~` toggle as purchase scheme and purchase discount — the
                      point of that key is keeping them off a customer-facing screen. */}
                  {!hidePurchaseDetailsInSell &&
                    cartData &&
                    (cartData.totalCost != null ||
                      cartData.revenueAfterTax != null ||
                      cartData.totalProfit != null ||
                      cartData.marginPercent != null) && (
                      <Stack
                        gap="xs"
                        className={productChrome.sectionDivider}
                        data-guide={SCAN_SELL_MARKS.margins}
                      >
                        <Text as="p" className={productChrome.billingAnalyticsLabel}>
                          Margins
                        </Text>
                        <SummaryRow
                          label="Total Cost"
                          value={`₹${(cartData.totalCost ?? 0).toFixed(2)}`}
                        />
                        {cartData.revenueAfterTax != null && (
                          <SummaryRow
                            label="Revenue (after tax)"
                            value={`₹${cartData.revenueAfterTax.toFixed(2)}`}
                          />
                        )}
                        {cartData.totalProfit != null && (
                          <SummaryRow
                            label="Profit"
                            value={`₹${cartData.totalProfit.toFixed(2)}`}
                          />
                        )}
                        {cartData.marginPercent != null && (
                          <SummaryRow
                            label="Margin"
                            value={`${cartData.marginPercent.toFixed(1)}%`}
                          />
                        )}
                      </Stack>
                    )}
                  <Inline
                    gap="sm"
                    width="full"
                    className={cartActionsStyle}
                    data-guide={SCAN_SELL_MARKS.payment}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      className={surfaceChrome.flexMin0}
                      onClick={handleClearCart}
                      disabled={!isEstimateEditable}
                    >
                      Clear Cart
                    </Button>
                    {isEstimateMode ? (
                      <>
                        {estimateState === 'OPEN' ? (
                          <Button
                            type="button"
                            variant="solid"
                            className={productChrome.flexGrow2}
                            onClick={() => void handleLockEstimate()}
                            data-guide={ESTIMATE_WORKSPACE_MARKS.lock}
                            disabled={
                              !activePurchaseId ||
                              (cartItems.length === 0 && menuCartLines.length === 0) ||
                              isLockingEstimate ||
                              isUpdatingCart ||
                              isLoadingCart
                            }
                          >
                            {isLockingEstimate ? 'Locking…' : 'Lock estimate'}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="outline"
                          className={surfaceChrome.flexMin0}
                          disabled={
                            !isEstimatePrintable ||
                            !activePurchaseId ||
                            (cartItems.length === 0 && menuCartLines.length === 0) ||
                            isUpdatingCart ||
                            isLoadingCart
                          }
                          onClick={() => setPrintEstimateOpen(true)}
                          data-guide={ESTIMATE_WORKSPACE_MARKS.print}
                        >
                          Print estimate
                        </Button>
                        {isEstimateConvertible ? (
                          <Button
                            type="button"
                            variant="solid"
                            className={productChrome.flexGrow2}
                            onClick={() => void handleConvertEstimate()}
                            data-guide={ESTIMATE_WORKSPACE_MARKS.convert}
                            disabled={
                              (cartItems.length === 0 && menuCartLines.length === 0) ||
                              isConvertingEstimate ||
                              isUpdatingCart ||
                              isLoadingCart
                            }
                          >
                            {isConvertingEstimate ? 'Converting…' : 'Convert to invoice'}
                          </Button>
                        ) : null}
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="solid"
                        className={productChrome.flexGrow2}
                        onClick={handleProcessPayment}
                        disabled={
                          (cartItems.length === 0 && menuCartLines.length === 0) ||
                          isProcessing ||
                          isUpdatingCart ||
                          isLoadingCart ||
                          cartBillingMode === 'BASIC'
                        }
                      >
                        {isProcessing
                          ? 'Processing...'
                          : isUpdatingCart
                          ? 'Updating...'
                          : 'Process Payment'}
                      </Button>
                    )}
                  </Inline>
                </Stack>
              }
            />
          )}
        </>
      )}

      {detailModalItem
        ? (() => {
            const apiItem = cartData?.items?.find(
              (i: CheckoutItemResponse) => i.inventoryId === detailModalItem.inventoryItem.id,
            );
            const inv = detailModalFullItem ?? detailModalItem.inventoryItem;
            const mrp = inv.maximumRetailPrice;
            const price = detailModalItem.price;
            const qty = detailModalItem.quantity;
            const addDisc = getEffectiveAdditionalDiscount(
              detailModalItem.inventoryItem.id,
              detailModalItem,
            );
            const schemeLabel =
              detailModalItem.schemeType === 'PERCENTAGE' &&
              detailModalItem.schemePercentage != null
                ? `${detailModalItem.schemePercentage}%`
                : detailModalItem.schemePayFor != null || detailModalItem.schemeFree != null
                ? `${detailModalItem.schemePayFor ?? 0} + ${detailModalItem.schemeFree ?? 0}`
                : '—';
            return (
              <Modal
                open
                onClose={() => setDetailModalItem(null)}
                size="lg"
                className={detailModalContentStyle}
              >
                <Inline
                  className={detailModalHeaderStyle}
                  justify="between"
                  align="center"
                  width="full"
                >
                  <Inline gap="md" align="center" flex="1">
                    <Box className={productChrome.detailModalHeroIcon} aria-hidden>
                      <Icon icon={Package} size="md" />
                    </Box>
                    <Stack gap="xs">
                      <Text variant="heading3">{inv.name || 'Product'}</Text>
                      {inv.companyName ? <Text color="secondary">{inv.companyName}</Text> : null}
                    </Stack>
                  </Inline>
                  <IconButton label="Close" onClick={() => setDetailModalItem(null)}>
                    <Icon icon={X} size="sm" />
                  </IconButton>
                </Inline>
                <Modal.Body>
                  <Stack gap="lg" className={detailModalBodyStyle}>
                    <Stack gap="md" className={detailModalSectionStyle}>
                      <DetailSectionHeader icon={ClipboardList} title="Product Information" />
                      <Grid columns={2}>
                        {detailModalFullItemLoading ? (
                          <DetailField icon={Loader2} label="Loading full details">
                            …
                          </DetailField>
                        ) : null}
                        {detailModalFullItemError ? (
                          <DetailField icon={AlertTriangle} label="Details">
                            {detailModalFullItemError}
                          </DetailField>
                        ) : null}
                        <DetailField icon={Tag} label="Product name">
                          {inv.name || '—'}
                        </DetailField>
                        {inv.companyName ? (
                          <DetailField icon={Building2} label="Company">
                            {inv.companyName}
                          </DetailField>
                        ) : null}
                        {inv.barcode ? (
                          <DetailField icon={Barcode} label="Barcode">
                            {inv.barcode}
                          </DetailField>
                        ) : null}
                        {inv.location ? (
                          <DetailField icon={MapPin} label="Location">
                            {inv.location}
                          </DetailField>
                        ) : null}
                        {inv.hsn || inv.batchNo ? (
                          <DetailField icon={Receipt} label="HSN / Batch">
                            {[inv.hsn, getExtensionFieldString(inv, 'batchNo')]
                              .filter(Boolean)
                              .join(' / ')}
                          </DetailField>
                        ) : null}
                        {hasInventoryExpiryDate(inv) ? (
                          <DetailField icon={Calendar} label="Expiry">
                            {formatInventoryExpiryDate(inv)}
                          </DetailField>
                        ) : null}
                        {inv.currentCount != null ||
                        inv.currentBaseCount != null ||
                        inv.availableCount != null ||
                        inv.availableBaseCount != null ? (
                          <DetailField icon={Package} label="Stock (available)">
                            {getShopAvailableDisplayCount(inv)}
                          </DetailField>
                        ) : null}
                        <DetailField icon={Hash} label="Quantity">
                          {qty}
                        </DetailField>
                        <DetailField icon={Receipt} label="Billing mode">
                          {normalizeBillingMode(inv.billingMode)}
                        </DetailField>
                      </Grid>
                    </Stack>
                    <Stack gap="md" className={detailModalSectionFlushStyle}>
                      <DetailSectionHeader icon={IndianRupee} title="Pricing" />
                      <Grid columns={2} gap="md">
                        <DetailField icon={Banknote} label="Selling Price" pricing>
                          <Text className={detailPriceValueStyle}>₹{price.toFixed(2)}</Text>
                        </DetailField>
                        <DetailField icon={Tag} label="MRP" pricing>
                          <Text className={detailMrpValueStyle}>₹{mrp.toFixed(2)}</Text>
                        </DetailField>
                        {mrp > 0 ? (
                          <DetailField icon={TrendingDown} label="Discount off MRP" pricing>
                            {(((mrp - price) / mrp) * 100).toFixed(1)}%
                          </DetailField>
                        ) : null}
                        {!hidePurchaseDetailsInSell ? (
                          <>
                            <DetailField icon={Percent} label="Purchase add. discount" pricing>
                              {(() => {
                                const v = getPurchaseAdditionalDiscount(
                                  detailModalItem.inventoryItem,
                                );
                                return v != null ? `${v}%` : '—';
                              })()}
                            </DetailField>
                            <DetailField icon={Gift} label="Purchase scheme/deal" pricing>
                              {formatPurchaseSchemeLabel(detailModalItem.inventoryItem)}
                            </DetailField>
                            {apiItem?.costTotal != null ? (
                              <DetailField icon={IndianRupee} label="Cost" pricing>
                                ₹{Number(apiItem.costTotal).toFixed(2)}
                              </DetailField>
                            ) : null}
                            {apiItem?.profit != null ? (
                              <DetailField icon={IndianRupee} label="Profit" pricing>
                                ₹{Number(apiItem.profit).toFixed(2)}
                              </DetailField>
                            ) : null}
                            {apiItem?.marginPercent != null ? (
                              <DetailField icon={Percent} label="Margin" pricing>
                                {Number(apiItem.marginPercent).toFixed(1)}%
                              </DetailField>
                            ) : null}
                          </>
                        ) : null}
                        <DetailField icon={Percent} label="Sale add. discount" pricing>
                          {addDisc != null ? `${addDisc}%` : '—'}
                        </DetailField>
                        <DetailField icon={Gift} label="Sale scheme/deal" pricing>
                          {schemeLabel}
                        </DetailField>
                        {normalizeBillingMode(detailModalItem.inventoryItem.billingMode) ===
                          'REGULAR' && apiItem?.sgst != null ? (
                          <DetailField icon={Percent} label="SGST" pricing>
                            {apiItem.sgst}%
                          </DetailField>
                        ) : null}
                        {normalizeBillingMode(detailModalItem.inventoryItem.billingMode) ===
                          'REGULAR' && apiItem?.cgst != null ? (
                          <DetailField icon={Percent} label="CGST" pricing>
                            {apiItem.cgst}%
                          </DetailField>
                        ) : null}
                        {apiItem?.discount != null ? (
                          <DetailField icon={IndianRupee} label="Discount (amount)" pricing>
                            ₹{Number(apiItem.discount).toFixed(2)}
                          </DetailField>
                        ) : null}
                        <DetailField icon={IndianRupee} label="Total amount" pricing>
                          <Text className={detailTotalValueStyle}>
                            ₹{(apiItem?.totalAmount ?? price * qty).toFixed(2)}
                          </Text>
                        </DetailField>
                      </Grid>
                      {detailModalItem.inventoryItem.pricingId &&
                      canEditAnyPriceField(productSearchAccess) ? (
                        <Box mt="md">
                          <Link
                            to={priceEditPath(
                              detailModalItem.inventoryItem.pricingId,
                              resolveInventoryDocumentId(detailModalItem.inventoryItem),
                            )}
                            state={{ productName: detailModalItem.inventoryItem.name }}
                          >
                            <Text color="primary">Edit price</Text>
                          </Link>
                        </Box>
                      ) : null}
                    </Stack>
                  </Stack>
                </Modal.Body>
              </Modal>
            );
          })()
        : null}

      {(() => {
        const printId = activePurchaseId ?? cartData?.purchaseId;
        if (!printEstimateOpen || !printId) return null;
        return (
          <PrintInvoiceModal
            isOpen
            onClose={() => setPrintEstimateOpen(false)}
            purchaseId={printId}
            invoiceNo={cartData?.estimateNo ?? undefined}
            documentLabel="Estimate"
            onError={(message) => notifyError(message)}
            onSuccess={(message) => notifySuccess(message)}
            onInfo={(message) => notifyInfo(message)}
          />
        );
      })()}

      <PhoneScannerDialog open={phoneScannerOpen} onClose={closePhoneScanner} link={phoneScanner} />

      <ConfirmDialog
        open={confirmingLeave}
        title="Go back to Dine In?"
        message="No items added. The customer details will be lost."
        confirmLabel="Leave"
        cancelLabel="Stay"
        onCancel={() => setConfirmingLeave(false)}
        onConfirm={leaveTable}
      />
      {table ? (
        <ConfirmDialog
          open={confirmingClear}
          title={`Clear the cart for ${table.tableName}?`}
          message="Every item is removed from this bill."
          confirmLabel="Clear cart"
          cancelLabel="Keep items"
          onCancel={() => setConfirmingClear(false)}
          onConfirm={() => {
            setConfirmingClear(false);
            void handleClearCart();
          }}
        />
      ) : null}

      {entryCards && !isCafeSell && !isLoadingCart ? (
        <StickyActionBar scroll>
          <ScanSellShortcutBar shortcuts={pageShortcuts} />
        </StickyActionBar>
      ) : null}
      {/* The shell's key strip is under the layer; the panel carries the same hints itself. */}
      {inPanel ? (
        <Box className={scanSellCafePanelKeysStyle}>
          <PageKeyStrip shortcuts={pageKeys} />
        </Box>
      ) : null}
    </Stack>
  );
}

function SearchDropdownItem({
  item,
  layout,
  visibility,
  onAddToCart,
  disabled,
  highlighted = false,
}: {
  item: InventoryItem;
  layout: ResolvedCardLayout;
  visibility: FieldVisibilityPolicy;
  onAddToCart: (item: InventoryItem, price?: number) => void;
  disabled: boolean;
  /** The row ArrowUp/Down landed on; Enter in the scan box adds it. */
  highlighted?: boolean;
}) {
  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    onAddToCart(item);
  };
  const rowId = `search-result-${item.id}`;
  useEffect(() => {
    if (highlighted) document.getElementById(rowId)?.scrollIntoView({ block: 'nearest' });
  }, [highlighted, rowId]);

  return (
    <Inline
      as="li"
      id={rowId}
      role="option"
      aria-selected={highlighted}
      justify="between"
      align="start"
      gap="md"
      className={cn(dropdownItemStyle, highlighted && dropdownItemHighlightedStyle)}
    >
      <Stack gap="xs" flex="1" minWidth="0">
        <Inline gap="sm" align="center">
          <Text weight="semibold" className={dropdownItemNameStyle}>
            {item.name || 'Unnamed Product'}
          </Text>
          <Badge variant="info">{item.billingMode === 'BASIC' ? 'BASIC' : 'REGULAR'}</Badge>
        </Inline>
        {/* The lines beneath the name are the shop's configured Scan & Sell layout. */}
        <CardLayoutBody item={item} layout={layout} visibility={visibility} variant="compact" />
      </Stack>
      <Button type="button" variant="solid" size="sm" onClick={handleAdd} disabled={disabled}>
        Add
      </Button>
    </Inline>
  );
}
