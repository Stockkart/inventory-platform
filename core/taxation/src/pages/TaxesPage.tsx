import { useRef, useState } from 'react';
import { Box, Stack } from '@inventory-platform/ui-kit';
import { usePageGuide } from '@inventory-platform/routing';
import { Gstr1Tab } from './Gstr1Tab';
import { Gstr2Tab } from './Gstr2Tab';
import { Gstr3bTab } from './Gstr3bTab';
import { TaxTabs, type TaxTabId } from '../ui/TaxTabs';
import { getDefaultPeriod } from '../ui/gstrFormat';
import { useGstr1ReportQuery } from '../queries/hooks';
import { TAXES_GUIDE_ID, TAXES_MARKS, taxesGuideSteps } from '../lib/taxesGuide';

export function TaxesPage() {
  const [activeTab, setActiveTab] = useState<TaxTabId>('gstr1');

  // Tour (spec guided-tour): GSTR-1 first, then the other two tabs, then back to where the user
  // was. It waits for this month's GSTR-1, which the GSTR-1 tab loads anyway (same query, no
  // second request).
  const gstr1 = useGstr1ReportQuery(getDefaultPeriod());
  const tabBeforeTour = useRef<TaxTabId | null>(null);
  usePageGuide({
    id: TAXES_GUIDE_ID,
    ready: activeTab !== 'gstr1' || !gstr1.isLoading,
    steps: taxesGuideSteps({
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
      <Box data-guide={TAXES_MARKS.tabs}>
        <TaxTabs activeTab={activeTab} onTabChange={setActiveTab} />
      </Box>
      {activeTab === 'gstr1' && <Gstr1Tab />}
      {activeTab === 'gstr2' && <Gstr2Tab />}
      {activeTab === 'gstr3b' && <Gstr3bTab />}
    </Stack>
  );
}
