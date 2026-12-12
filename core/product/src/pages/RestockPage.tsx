import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { usePageGuide } from '@inventory-platform/routing';
import { RESTOCK_GUIDE_ID, RESTOCK_GUIDE_STEPS, RESTOCK_MARKS } from '../lib/pageGuides';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  ChoiceList,
  EmptyState,
  FilterDropdown,
  Icon,
  Inline,
  Input,
  InputGroup,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Stack,
  Text,
  cn,
  inputGroupClasses,
  productChrome,
} from '@inventory-platform/ui-kit';
import { useAuthStore, useNotify, useShopCapabilitiesStore } from '@inventory-platform/session';
import { ChevronDown, ChevronRight, Copy, Printer } from 'lucide-react';
import {
  COVER_DAY_PRESETS,
  DEFAULT_COVER_DAYS,
  MAX_COVER_DAYS,
  MIN_COVER_DAYS,
  type PurchaseSuggestionItem,
} from '../model/purchaseSuggestions.types';
import {
  ALL_VENDORS,
  NO_VENDOR,
  buyQuantity,
  buyQuantityInBaseUnit,
  calculation,
  cover,
  expiringUnsold,
  expiryLabel,
  formatQuantity,
  formatRupees,
  groupByVendor,
  inDisplayUnit,
  isExpired,
  orderLines,
  orderText,
  orderValue,
  outOfStockNote,
  parseCoverDays,
  sellsLabel,
  tabCount,
  trend,
  visibleItems,
  weekBars,
  type BuyTab,
  type VendorGroup,
} from '../lib/purchaseSuggestions';
import { openRestockOrderPrintWindow } from '../lib/printRestockOrder';
import { usePurchaseSuggestionsQuery } from '../queries/purchaseSuggestions.queries';

export function meta() {
  return [
    { title: 'Restock - StockKart' },
    {
      name: 'description',
      content:
        'How much of each product to order, from how it has been selling and what is in stock',
    },
  ];
}

/** The period switch's value when the user types their own number of days. */
const CUSTOM = 'custom';

const COVER_OPTIONS = [
  ...COVER_DAY_PRESETS.map((days) => ({ value: String(days), label: `${days} days` })),
  { value: CUSTOM, label: 'Custom' },
];

/** How long after the last keystroke a typed period is applied. */
const CUSTOM_APPLY_DELAY_MS = 400;

const TABS: Array<{ tab: BuyTab; label: string }> = [
  { tab: 'toBuy', label: 'To buy' },
  { tab: 'outOfStock', label: 'Out of stock' },
  { tab: 'tooNew', label: 'New products' },
];

const EMPTY_COPY: Record<BuyTab, { title: string; description: string }> = {
  toBuy: {
    title: 'Nothing to buy right now',
    description: 'Every product that is selling has enough stock for this period.',
  },
  outOfStock: {
    title: 'Nothing is out of stock',
    description: 'Every product that is selling still has stock on the shelf.',
  },
  tooNew: {
    title: 'No new products',
    description: 'Products stocked in the last two weeks appear here until they have enough sales.',
  },
};

/** Stock running out within this many days is shown in red rather than amber. */
const URGENT_DAYS = 3;

/** The period the list was worked out for. */
interface Period {
  coverDays: number;
  safetyDays: number;
  lookbackDays: number;
}

/** What opens under a row: the weekly sales, the sum behind the quantity, and the lots in stock. */
function BuyDetail({
  item,
  period,
  id,
}: {
  item: PurchaseSuggestionItem;
  period: Period;
  id: string;
}) {
  const bars = weekBars(item);
  const sum = calculation(item, period.coverDays, period.safetyDays);
  const unsold = expiringUnsold(item);
  const wasOut = outOfStockNote(item, period.lookbackDays);

  return (
    <Box id={id} role="row" className={productChrome.buyDetail}>
      <Box role="cell" className={productChrome.buyDetailGrid}>
        <Stack gap="sm">
          <Text as="h4" className={productChrome.buyDetailTitle}>
            Sales in the last {bars.length} weeks
          </Text>
          {bars.some((bar) => bar.height > 0) ? (
            <>
              <Box
                role="img"
                aria-label={`Weekly sales, oldest first: ${bars.map((bar) => bar.sold).join(', ')}`}
                className={productChrome.buyWeeks}
              >
                {bars.map((bar) => (
                  <Box
                    key={bar.label}
                    className={productChrome.buyWeek}
                    title={`${bar.label}: ${bar.sold}`}
                  >
                    <Box
                      className={productChrome.buyWeekBar}
                      style={
                        {
                          ['--buy-bar' as string]: `${Math.round(bar.height * 100)}%`,
                        } as CSSProperties
                      }
                    />
                  </Box>
                ))}
              </Box>
              <Inline justify="between" width="full">
                <Text as="span" variant="caption" color="secondary">
                  {bars.length} weeks ago
                </Text>
                <Text as="span" variant="caption" color="secondary">
                  This week
                </Text>
              </Inline>
            </>
          ) : (
            <Text variant="caption" color="secondary">
              No sales in this time.
            </Text>
          )}
        </Stack>

        <Stack gap="sm">
          <Text as="h4" className={productChrome.buyDetailTitle}>
            How this number is worked out
          </Text>
          {sum ? (
            <Box as="ol" className={productChrome.buySteps}>
              <Box as="li">
                Sells <Text as="strong">{sum.rate}</Text>. Recent weeks count more
                {wasOut ? ', and days it was out of stock are left out.' : '.'}
              </Box>
              <Box as="li">
                {period.coverDays} days plus {period.safetyDays} extra is {sum.days} days. That
                needs <Text as="strong">{sum.needed}</Text>.
              </Box>
              <Box as="li">
                On the shelf and able to sell: <Text as="strong">{sum.usable}</Text>
                {unsold > 0 ? ` (${inDisplayUnit(unsold, item)} more will expire first).` : '.'}
              </Box>
              <Box as="li">
                To buy: <Text as="strong">{sum.shortfall}</Text>
                {sum.packs ? (
                  <>
                    , which is <Text as="strong">{sum.packs}</Text> in whole packs.
                  </>
                ) : (
                  '.'
                )}
              </Box>
            </Box>
          ) : (
            <Text variant="caption" color="secondary">
              Not enough sales yet for a number. A product needs two weeks since it was first
              stocked, and at least a week on the shelf in the last {period.lookbackDays} days.
            </Text>
          )}
        </Stack>

        <Stack gap="sm">
          <Text as="h4" className={productChrome.buyDetailTitle}>
            Stock on the shelf
          </Text>
          {item.lots.length > 0 ? (
            <Box as="ul" className={productChrome.buyLots}>
              {item.lots.map((lot, index) => (
                <Box
                  as="li"
                  key={`${lot.batchNo ?? 'lot'}-${index}`}
                  className={productChrome.buyLot}
                >
                  <Text as="span">{lot.batchNo ? `Batch ${lot.batchNo}` : 'No batch number'}</Text>
                  <Text as="span">{inDisplayUnit(lot.quantity, item)}</Text>
                  <Text
                    as="span"
                    variant="caption"
                    className={isExpired(lot) ? productChrome.buyWarning : undefined}
                    color={isExpired(lot) ? undefined : 'secondary'}
                  >
                    {expiryLabel(lot)}
                  </Text>
                </Box>
              ))}
            </Box>
          ) : (
            <Text variant="caption" color="secondary">
              Nothing in stock.
            </Text>
          )}
        </Stack>
      </Box>
    </Box>
  );
}

function BuyRow({ item, period }: { item: PurchaseSuggestionItem; period: Period }) {
  const [open, setOpen] = useState(false);
  const detailId = `restock-detail-${item.productId}`;
  const outOfStock = item.usableStock <= 0;
  const wasOut = outOfStockNote(item, period.lookbackDays);
  const quantity = buyQuantity(item);
  const inBaseUnit = buyQuantityInBaseUnit(item);
  const unsold = expiringUnsold(item);
  const urgent = outOfStock || (item.daysLeft ?? 0) <= URGENT_DAYS;
  const moving = trend(item);
  const reach = cover(item, period.coverDays, period.safetyDays);
  const name = item.name || 'Unnamed product';

  return (
    <>
      <Box className={cn(productChrome.buyRow, open && productChrome.buyRowOpen)} role="row">
        <Box className={productChrome.buyProduct} role="cell">
          <Button
            type="button"
            variant="ghost"
            align="start"
            className={productChrome.buyToggle}
            aria-expanded={open}
            aria-controls={detailId}
            aria-label={`${name}: ${open ? 'hide' : 'show'} details`}
            onClick={() => setOpen((was) => !was)}
            leftIcon={<Icon icon={open ? ChevronDown : ChevronRight} size="sm" />}
          >
            <Text as="span" weight="semibold" className={productChrome.buyName}>
              {name}
            </Text>
          </Button>
          {item.companyName ? (
            <Text as="span" variant="caption" color="secondary" className={productChrome.buyMaker}>
              {item.companyName}
            </Text>
          ) : null}
        </Box>

        <Box className={productChrome.buySells} role="cell">
          <Text as="span" className={productChrome.buyLabel}>
            Sells
          </Text>
          <Text as="span">
            {sellsLabel(item)}
            {moving ? (
              <Text
                as="span"
                className={productChrome.buyTrend}
                title="Compared with the 30 days before"
                aria-label={`${moving.text} ${
                  moving.direction === 'up' ? 'faster' : 'slower'
                } than the 30 days before`}
              >
                {moving.direction === 'up' ? '▲' : '▼'} {moving.text}
              </Text>
            ) : null}
          </Text>
          <Text as="span" variant="caption" color="secondary">
            {inDisplayUnit(item.soldLast30, item)} in 30 days
          </Text>
          {wasOut ? (
            <Text as="span" variant="caption" className={productChrome.buyWarning}>
              {wasOut}
            </Text>
          ) : null}
        </Box>

        <Box className={productChrome.buyStock} role="cell">
          <Text as="span" className={productChrome.buyLabel}>
            In stock
          </Text>
          <Text as="span">{inDisplayUnit(item.stock, item)}</Text>
          {unsold > 0 ? (
            <Text as="span" variant="caption" className={productChrome.buyWarning}>
              {inDisplayUnit(unsold, item)} will expire unsold
            </Text>
          ) : null}
        </Box>

        <Box className={productChrome.buyLasts} role="cell">
          <Text as="span" className={productChrome.buyLabel}>
            Lasts
          </Text>
          <Badge variant={urgent ? 'danger' : 'warning'}>{reach.label}</Badge>
          {/* How far the stock reaches into the days the order must cover. The words say it too. */}
          <Box
            aria-hidden
            className={cn(productChrome.buyReach, urgent && productChrome.buyReachUrgent)}
            style={
              { ['--buy-reach' as string]: `${Math.round(reach.fraction * 100)}%` } as CSSProperties
            }
          />
        </Box>

        <Box className={productChrome.buyOrder} role="cell">
          <Text as="span" className={productChrome.buyLabel}>
            Buy
          </Text>
          {quantity ? (
            <>
              <Text as="span" weight="bold" className={productChrome.buyQuantity}>
                {quantity}
              </Text>
              {inBaseUnit ? (
                <Text as="span" variant="caption" color="secondary">
                  {inBaseUnit}
                </Text>
              ) : null}
            </>
          ) : (
            <Text as="span" variant="caption" color="secondary">
              Not enough sales yet
            </Text>
          )}
        </Box>

        <Box className={productChrome.buyCost} role="cell">
          <Text as="span" className={productChrome.buyLabel}>
            Est. cost
          </Text>
          {item.estimatedCost != null ? (
            <Text as="span">{formatRupees(item.estimatedCost)}</Text>
          ) : (
            <Text as="span" color="secondary" aria-label="Cost not known">
              —
            </Text>
          )}
        </Box>
      </Box>
      {open ? <BuyDetail item={item} period={period} id={detailId} /> : null}
    </>
  );
}

/** One number of the summary strip. */
function Tile({
  label,
  value,
  hint,
  alert,
}: {
  label: string;
  value: string;
  hint: string;
  alert?: boolean;
}) {
  return (
    <Box role="listitem" className={productChrome.buyTile}>
      <Text as="span" className={productChrome.buyTileLabel}>
        {label}
      </Text>
      <Text
        as="span"
        className={cn(productChrome.buyTileValue, alert && productChrome.buyTileAlert)}
      >
        {value}
      </Text>
      <Text as="span" variant="caption" color="secondary">
        {hint}
      </Text>
    </Box>
  );
}

/** "₹4,200", or "₹4,200 + 2 without a cost" when some rows have no known cost. */
function costSummary(value: { estimatedCost: number | null; uncosted: number }): string | null {
  if (value.estimatedCost == null) return null;
  const amount = `About ${formatRupees(value.estimatedCost)}`;
  return value.uncosted > 0 ? `${amount}, plus ${value.uncosted} with no known cost` : amount;
}

/** One vendor's heading: who, how many products, roughly how much, and the order to send them. */
function VendorHeading({ group, shopName }: { group: VendorGroup; shopName?: string | null }) {
  const lines = orderLines(group.items);
  const vendorName = group.key === 'none' ? null : group.name;
  const cost = costSummary(group);

  const print = () => {
    try {
      openRestockOrderPrintWindow({
        shopName,
        vendorName,
        printedAt: new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' }),
        lines,
      });
    } catch (err) {
      useNotify.error(err instanceof Error ? err.message : 'Could not print the order');
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(orderText({ shopName, vendorName, lines }));
      useNotify.success('Order copied. Paste it in a message to the vendor.');
    } catch {
      useNotify.error('Could not copy the order');
    }
  };

  return (
    <Box className={productChrome.buyVendor} role="row">
      <Box className={productChrome.buyVendorName} role="rowheader">
        <Text as="h3" className={productChrome.buyVendorTitle}>
          {group.name}
        </Text>
        <Text as="span" variant="caption" color="secondary">
          {group.items.length} product{group.items.length === 1 ? '' : 's'}
          {cost ? ` · ${cost}` : ''}
        </Text>
      </Box>
      {lines.length > 0 ? (
        <Inline
          gap="xs"
          role="cell"
          className={productChrome.buyVendorActions}
          data-guide={RESTOCK_MARKS.send}
        >
          <Button
            type="button"
            size="sm"
            variant="ghost"
            leftIcon={<Icon icon={Copy} size="sm" />}
            onClick={() => void copy()}
            aria-label={`Copy order for ${group.name}`}
          >
            Copy
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            leftIcon={<Icon icon={Printer} size="sm" />}
            onClick={print}
            aria-label={`Print order for ${group.name}`}
          >
            Print order
          </Button>
        </Inline>
      ) : null}
    </Box>
  );
}

export function RestockPage() {
  /** The period the list is for. A preset applies at once; a typed one once it is valid. */
  const [coverDays, setCoverDays] = useState<number>(DEFAULT_COVER_DAYS);
  /** Which choice of the period switch is on: a preset's days, or Custom. */
  const [coverChoice, setCoverChoice] = useState(String(DEFAULT_COVER_DAYS));
  const [customText, setCustomText] = useState('');
  const customDays = parseCoverDays(customText);
  const isCustom = coverChoice === CUSTOM;

  const chooseCover = (choice: string) => {
    setCoverChoice(choice);
    if (choice === CUSTOM) {
      // Start from the period on screen, so picking Custom changes nothing until a number is typed.
      setCustomText(String(coverDays));
    } else {
      setCoverDays(Number(choice));
    }
  };

  // A typed period is applied a moment after the user stops typing, so "45" asks for the list
  // once, not once for "4" and again for "45".
  useEffect(() => {
    if (!isCustom || customDays == null) return;
    const timer = window.setTimeout(() => setCoverDays(customDays), CUSTOM_APPLY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isCustom, customDays]);

  const [tab, setTab] = useState<BuyTab>('toBuy');
  const [search, setSearch] = useState('');
  const [vendor, setVendor] = useState(ALL_VENDORS);
  const [vendorOpen, setVendorOpen] = useState(false);
  // The order names the shop it comes from. After a page reload the session no longer holds the
  // shop, so the name falls back to the user's list of shops and then to the copy the dashboard
  // shell keeps in this browser (`shopName`, rewritten whenever the active shop is known).
  const sessionShopName = useAuthStore(
    (state) =>
      state.shop?.name?.trim() ||
      state.user?.shops?.find((shop) => shop.shopId === state.user?.shopId)?.shopName?.trim(),
  );
  // Blank counts as unknown, hence `||`.
  const shopName =
    sessionShopName ||
    (typeof window === 'undefined' ? null : window.localStorage.getItem('shopName'));

  // A menu-based shop (a cafe) sells dishes, which use no tracked stock. Only what it sells
  // straight from stock has sales to learn from, and the page says so.
  const activeShopId = useAuthStore((state) => state.user?.shopId ?? null);
  const menuShop = useShopCapabilitiesStore(
    (state) =>
      (activeShopId ? state.byShopId[activeShopId]?.sellSurface : undefined) === 'MENU_LIST',
  );

  const { data, isLoading, isError, isPlaceholderData } = usePurchaseSuggestionsQuery(coverDays);
  usePageGuide({ id: RESTOCK_GUIDE_ID, steps: RESTOCK_GUIDE_STEPS, ready: !isLoading });

  /** Every vendor on the buying list, for the vendor filter; "No vendor" last. */
  const vendorOptions = useMemo(
    () => [
      { value: ALL_VENDORS, label: 'All vendors' },
      ...groupByVendor(visibleItems(data?.items ?? [], 'toBuy', '')).map((group) => ({
        value: group.key,
        label: group.name,
        hint: `${group.items.length} product${group.items.length === 1 ? '' : 's'}`,
      })),
    ],
    [data],
  );
  // A vendor that is no longer on the list (another period) falls back to all vendors.
  const activeVendor = vendorOptions.some((option) => option.value === vendor)
    ? vendor
    : ALL_VENDORS;
  const vendorLabel =
    vendorOptions.find((option) => option.value === activeVendor)?.label ?? 'All vendors';

  const rows = useMemo(
    () => visibleItems(data?.items ?? [], tab, search, activeVendor),
    [data, tab, search, activeVendor],
  );
  /** New products have nothing to order, so they are one plain list; the rest go by vendor. */
  const groups = useMemo(() => (tab === 'tooNew' ? null : groupByVendor(rows)), [rows, tab]);
  /** The whole buying list in four numbers, whatever tab, vendor or search is on. */
  const summary = useMemo(() => {
    const toBuy = visibleItems(data?.items ?? [], 'toBuy', '');
    return {
      value: orderValue(toBuy),
      vendors: groupByVendor(toBuy).filter((group) => group.key !== NO_VENDOR).length,
    };
  }, [data]);
  const tabOptions = TABS.map(({ tab: value, label }) => ({
    value,
    label: data ? `${label} · ${formatQuantity(tabCount(data, value))}` : label,
  }));

  /** Rows the server held back; only the to-buy list can be longer than what it sends. */
  const hidden =
    data && tab === 'toBuy' && !search.trim() && activeVendor === ALL_VENDORS
      ? Math.max(0, data.counts.toBuy - rows.length)
      : 0;

  return (
    <Stack gap="md" width="full" maxWidth="xl" mx="auto">
      <PageHeader
        description={
          menuShop
            ? 'How much to order of the items you sell straight from stock, such as bottled drinks and packaged snacks, worked out from the last 90 days of sales. Menu dishes and their ingredients are not covered.'
            : 'How much to order so you do not run out, worked out from the last 90 days of sales and what is in stock now.'
        }
      />

      <Card>
        <CardBody>
          <Stack gap="md">
            <Box className={productChrome.buyToolbar}>
              <Stack gap="xs" data-guide={RESTOCK_MARKS.period}>
                <Text as="span" variant="caption" weight="semibold" color="secondary">
                  Stock should last
                </Text>
                <Inline gap="sm" align="center" flexWrap>
                  <SegmentedControl
                    aria-label="How many days the order should cover"
                    value={coverChoice}
                    onChange={chooseCover}
                    options={COVER_OPTIONS}
                  />
                  {isCustom ? (
                    <InputGroup hasError={customDays == null} className={productChrome.buyCustom}>
                      <Input
                        autoFocus
                        inputMode="numeric"
                        maxLength={3}
                        value={customText}
                        onChange={(event) => setCustomText(event.target.value)}
                        onFocus={(event) => event.target.select()}
                        aria-label="Number of days"
                        aria-invalid={customDays == null}
                        className={inputGroupClasses.main}
                      />
                      <Text as="span" aria-hidden className={productChrome.buyCustomUnit}>
                        days
                      </Text>
                    </InputGroup>
                  ) : null}
                </Inline>
                {isCustom && customDays == null ? (
                  <Text as="span" variant="caption" className={productChrome.buyCustomError}>
                    Enter a number of days from {MIN_COVER_DAYS} to {MAX_COVER_DAYS}.
                  </Text>
                ) : null}
              </Stack>
              <SearchInput
                grow
                value={search}
                onChange={setSearch}
                placeholder="Search product, company, vendor or barcode"
                aria-label="Search products"
                className={productChrome.buySearch}
              />
            </Box>

            <Inline gap="sm" align="center" flexWrap data-guide={RESTOCK_MARKS.show}>
              <SegmentedControl
                aria-label="Which products to show"
                value={tab}
                onChange={setTab}
                options={tabOptions}
              />
              {vendorOptions.length > 2 ? (
                <FilterDropdown
                  label="Vendor"
                  value={vendorLabel}
                  panelTitle="Show one vendor"
                  open={vendorOpen}
                  onOpenChange={setVendorOpen}
                  count={activeVendor === ALL_VENDORS ? undefined : 1}
                >
                  <ChoiceList
                    aria-label="Vendors"
                    options={vendorOptions}
                    value={activeVendor}
                    onChange={(picked) => {
                      setVendor(picked);
                      setVendorOpen(false);
                    }}
                  />
                </FilterDropdown>
              ) : null}
            </Inline>

            {data ? (
              <Text variant="caption" color="secondary">
                Quantities cover {data.coverDays} days of sales plus {data.safetyDays} extra days as
                a margin. Open a product to see how its number is worked out.
              </Text>
            ) : null}
          </Stack>
        </CardBody>
      </Card>

      {data ? (
        <Box
          className={productChrome.buyTiles}
          role="list"
          aria-label="Summary"
          data-guide={RESTOCK_MARKS.tiles}
        >
          <Tile label="To buy" value={formatQuantity(data.counts.toBuy)} hint="products" />
          <Tile
            label="Out of stock"
            value={formatQuantity(data.counts.outOfStock)}
            hint="still selling"
            alert={data.counts.outOfStock > 0}
          />
          <Tile
            label="Order value"
            value={
              summary.value.estimatedCost == null ? '—' : formatRupees(summary.value.estimatedCost)
            }
            hint={
              summary.value.uncosted > 0
                ? `plus ${summary.value.uncosted} with no known cost`
                : 'at the last purchase price'
            }
          />
          <Tile label="Vendors" value={formatQuantity(summary.vendors)} hint="to order from" />
        </Box>
      ) : null}

      {isLoading ? (
        <CenteredLoader label="Working out what to buy…" />
      ) : isError || !data ? (
        <Alert variant="danger">Could not load the list. Please try again.</Alert>
      ) : rows.length === 0 ? (
        <Card>
          <CardBody>
            {search.trim() ? (
              <EmptyState
                title="No products match your search"
                description="Check the spelling, or clear the search to see the whole list."
              />
            ) : (
              <EmptyState {...EMPTY_COPY[tab]} />
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <Box
            role="table"
            aria-label="Products to buy"
            data-guide={RESTOCK_MARKS.list}
            aria-busy={isPlaceholderData}
            className={cn(productChrome.buyList, isPlaceholderData && productChrome.buyListStale)}
          >
            <Box className={productChrome.buyHead} role="row">
              <Text as="span" role="columnheader">
                Product
              </Text>
              <Text as="span" role="columnheader">
                Sells
              </Text>
              <Text as="span" role="columnheader">
                In stock
              </Text>
              <Text as="span" role="columnheader">
                Lasts
              </Text>
              <Text as="span" role="columnheader" className={productChrome.buyHeadEnd}>
                Buy
              </Text>
              <Text as="span" role="columnheader" className={productChrome.buyHeadEnd}>
                Est. cost
              </Text>
            </Box>
            {groups
              ? groups.map((group) => (
                  <Box key={group.key} role="rowgroup" className={productChrome.buyGroup}>
                    <VendorHeading group={group} shopName={shopName} />
                    {group.items.map((item) => (
                      <BuyRow key={item.productId} item={item} period={data} />
                    ))}
                  </Box>
                ))
              : rows.map((item) => <BuyRow key={item.productId} item={item} period={data} />)}
          </Box>
          {hidden > 0 ? (
            <Text variant="caption" color="secondary" className={productChrome.buyFootnote}>
              Showing the {formatQuantity(rows.length)} most urgent. {formatQuantity(hidden)} more
              products also need buying; search to find one.
            </Text>
          ) : null}
        </Card>
      )}
    </Stack>
  );
}
