import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Box, PageHeader, Stack } from '@inventory-platform/ui-kit';
import { usePageGuide } from '@inventory-platform/routing';
import { SalesAnalytics } from '../ui/SalesAnalytics';
import { ProfitAnalytics } from '../ui/ProfitAnalytics';
import { VendorAnalytics } from '../ui/VendorAnalytics';
import { CustomerAnalytics } from '../ui/CustomerAnalytics';
import { ProductAnalytics } from '../ui/ProductAnalytics';
import { InventoryAnalytics } from '../ui/InventoryAnalytics';
import { AnalyticsTabs, type AnalyticsTabId } from '../ui/AnalyticsTabs';
import { ANALYTICS_GUIDE_ID, ANALYTICS_MARKS, analyticsGuideSteps } from '../lib/analyticsGuide';

export function AnalyticsPage() {
  // A link from the Sell screen opens one customer: ?tab=customers&customerId=…
  const [searchParams] = useSearchParams();
  const linkedCustomerId =
    searchParams.get('tab') === 'customers' ? searchParams.get('customerId') : null;
  const [activeTab, setActiveTab] = useState<AnalyticsTabId>(
    searchParams.get('tab') === 'customers' ? 'customers' : 'sales',
  );

  // Tour (spec guided-tour): opens each tab in turn, then puts back the one the user was on.
  const tabBeforeTour = useRef<AnalyticsTabId | null>(null);
  usePageGuide({
    id: ANALYTICS_GUIDE_ID,
    steps: analyticsGuideSteps({
      showTab: (tab) => {
        if (tabBeforeTour.current === null) tabBeforeTour.current = activeTab;
        setActiveTab(tab);
      },
    }),
    onClose: () => {
      if (tabBeforeTour.current !== null) setActiveTab(tabBeforeTour.current);
      tabBeforeTour.current = null;
    },
  });

  return (
    <Stack gap="md" width="full" maxWidth="xl" mx="auto">
      <PageHeader description="Comprehensive insights on sales and profit performance" />
      <Box data-guide={ANALYTICS_MARKS.tabs}>
        <AnalyticsTabs activeTab={activeTab} onTabChange={setActiveTab} />
      </Box>
      <Box data-guide={ANALYTICS_MARKS.panel} data-analytics-tab={activeTab}>
        {activeTab === 'sales' && <SalesAnalytics />}
        {activeTab === 'profit' && <ProfitAnalytics />}
        {activeTab === 'inventory' && <InventoryAnalytics />}
        {activeTab === 'vendors' && <VendorAnalytics />}
        {activeTab === 'customers' && (
          <CustomerAnalytics initialCustomerId={linkedCustomerId ?? undefined} />
        )}
        {activeTab === 'products' && <ProductAnalytics />}
      </Box>
    </Stack>
  );
}
