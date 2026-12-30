import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import {
  Box,
  Button,
  Inline,
  PageHeader,
  Stack,
  accountingChrome,
  cn,
} from '@inventory-platform/ui-kit';
import {
  PurchaseList,
  RefundHistoryList,
  VendorReturnHistoryList,
  HistoryFiltersBar,
  EMPTY_HISTORY_FILTERS,
  hasActiveHistoryFilters,
} from '../ui';
import type { HistoryFilters, HistoryTab } from '../ui';
import {
  isCustomerReturnEnabled,
  isVendorReturnEnabled,
  usePageGuide,
} from '@inventory-platform/routing';
import { HISTORY_GUIDE_ID, HISTORY_MARKS, historyGuideSteps } from '../lib/pageGuides';
import { useAuthStore, useShopCapabilitiesStore } from '@inventory-platform/session';
import { VendorInvoicesPage } from './VendorInvoicesPage';

/** Map legacy state from older redirects/bookmarks */
function coerceHistoryTab(v: string | undefined): HistoryTab | undefined {
  if (v === 'saleHistory' || v === 'purchaseHistory') return v;
  if (v === 'customerReturns' || v === 'customerReturnHistory') {
    return 'customerReturnHistory';
  }
  if (v === 'vendorReturns' || v === 'vendorReturnHistory') {
    return 'vendorReturnHistory';
  }
  return undefined;
}

function parseHistoryTab(state: unknown): HistoryTab {
  if (
    typeof state === 'object' &&
    state !== null &&
    'historyTab' in state &&
    typeof (state as { historyTab: unknown }).historyTab === 'string'
  ) {
    const raw = coerceHistoryTab((state as { historyTab: string }).historyTab);
    if (raw != null) return raw;
  }
  return 'saleHistory';
}

/** The filters a link asks for: one invoice, or none. The search reads the number as a pattern. */
function parseHistoryFilters(state: unknown): HistoryFilters {
  const invoiceNo = (state as { invoiceNo?: unknown } | null)?.invoiceNo;
  if (typeof invoiceNo !== 'string') return EMPTY_HISTORY_FILTERS;
  return {
    ...EMPTY_HISTORY_FILTERS,
    invoiceNo: invoiceNo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  };
}

function isTabEnabled(tab: HistoryTab, customerReturn: boolean, vendorReturn: boolean): boolean {
  if (tab === 'customerReturnHistory') return customerReturn;
  if (tab === 'vendorReturnHistory') return vendorReturn;
  return true;
}

export function meta() {
  return [
    { title: 'History - StockKart' },
    {
      name: 'description',
      content:
        'Browse sale history, purchase invoices, customer return history, and supplier return history',
    },
  ];
}

export function HistoryPage() {
  const location = useLocation();
  const activeShopId = useAuthStore((s) => s.user?.shopId ?? null);
  const fetchCapabilities = useShopCapabilitiesStore((s) => s.fetchCapabilities);
  const shopCapabilities = useShopCapabilitiesStore((s) =>
    activeShopId ? s.byShopId[activeShopId] : undefined,
  );

  const customerReturnEnabled = isCustomerReturnEnabled(shopCapabilities);
  const vendorReturnEnabled = isVendorReturnEnabled(shopCapabilities);
  const showReturnHints = customerReturnEnabled || vendorReturnEnabled;

  const [activeTab, setActiveTab] = useState<HistoryTab>(() => parseHistoryTab(location.state));
  const [draftFilters, setDraftFilters] = useState<HistoryFilters>(() =>
    parseHistoryFilters(location.state),
  );
  const [appliedFilters, setAppliedFilters] = useState<HistoryFilters>(() =>
    parseHistoryFilters(location.state),
  );

  useEffect(() => {
    void fetchCapabilities();
  }, [fetchCapabilities]);

  useEffect(() => {
    setActiveTab(parseHistoryTab(location.state));
  }, [location.state, location.key]);

  useEffect(() => {
    if (!isTabEnabled(activeTab, customerReturnEnabled, vendorReturnEnabled)) {
      setActiveTab('saleHistory');
    }
  }, [activeTab, customerReturnEnabled, vendorReturnEnabled]);

  const subtitle = useMemo(() => {
    if (!showReturnHints) {
      return 'Read-only timelines: sale invoices and supplier purchase bills.';
    }
    const labels: string[] = [];
    if (customerReturnEnabled) labels.push('Return to customer');
    if (vendorReturnEnabled) labels.push('Return to vendor');
    const joined = labels.length === 2 ? `${labels[0]} or ${labels[1]}` : labels[0] ?? '';
    return `Read-only timelines: invoices and past returns — use ${joined} under Products & Sales to record new returns`;
  }, [customerReturnEnabled, showReturnHints, vendorReturnEnabled]);

  // Tour (spec guided-tour): its steps switch tabs to show each record, then it puts the user back
  // on the tab they were on.
  const tabBeforeTour = useRef<HistoryTab | null>(null);
  usePageGuide({
    id: HISTORY_GUIDE_ID,
    ready: shopCapabilities !== undefined,
    steps: historyGuideSteps({
      showTab: (tab) => {
        if (tabBeforeTour.current === null) tabBeforeTour.current = activeTab;
        setActiveTab(tab);
      },
      customerReturns: customerReturnEnabled,
      supplierReturns: vendorReturnEnabled,
    }),
    onClose: () => {
      if (tabBeforeTour.current !== null) setActiveTab(tabBeforeTour.current);
      tabBeforeTour.current = null;
    },
  });

  const tabs: Array<{ id: HistoryTab; label: string }> = [
    { id: 'saleHistory', label: 'Sale history' },
    { id: 'purchaseHistory', label: 'Purchase history' },
  ];
  if (customerReturnEnabled) {
    tabs.push({
      id: 'customerReturnHistory',
      label: 'Customer return history',
    });
  }
  if (vendorReturnEnabled) {
    tabs.push({
      id: 'vendorReturnHistory',
      label: 'Supplier return history',
    });
  }

  return (
    <Stack gap="md">
      <Box
        as="nav"
        aria-label="History sections"
        overflow="auto"
        className={accountingChrome.navTabBar}
        data-guide={HISTORY_MARKS.tabs}
      >
        <Inline gap="none">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                type="button"
                size="sm"
                variant="ghost"
                role="tab"
                aria-selected={active}
                className={cn(accountingChrome.navTab, active && accountingChrome.navTabActive)}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </Button>
            );
          })}
        </Inline>
      </Box>

      <PageHeader description={subtitle} />

      <Box data-guide={HISTORY_MARKS.filters}>
        <HistoryFiltersBar
          filters={draftFilters}
          onChange={setDraftFilters}
          onApply={() => setAppliedFilters({ ...draftFilters })}
          onClear={() => {
            setDraftFilters(EMPTY_HISTORY_FILTERS);
            setAppliedFilters(EMPTY_HISTORY_FILTERS);
          }}
          activeTab={activeTab}
          hasAppliedFilters={hasActiveHistoryFilters(appliedFilters, activeTab)}
        />
      </Box>

      {activeTab === 'saleHistory' ? (
        <Box data-guide={HISTORY_MARKS.sales}>
          <PurchaseList filters={appliedFilters} />
        </Box>
      ) : null}
      {activeTab === 'purchaseHistory' ? (
        <Box data-guide={HISTORY_MARKS.purchases}>
          <VendorInvoicesPage embedded filters={appliedFilters} />
        </Box>
      ) : null}
      {customerReturnEnabled && activeTab === 'customerReturnHistory' ? (
        <Box data-guide={HISTORY_MARKS.customerReturns}>
          <RefundHistoryList filters={appliedFilters} />
        </Box>
      ) : null}
      {vendorReturnEnabled && activeTab === 'vendorReturnHistory' ? (
        <Box data-guide={HISTORY_MARKS.supplierReturns}>
          <VendorReturnHistoryList filters={appliedFilters} />
        </Box>
      ) : null}
    </Stack>
  );
}
