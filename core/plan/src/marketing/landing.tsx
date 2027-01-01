import { FormKeyboardNavScope } from '@inventory-platform/routing';
import { Box } from '@inventory-platform/ui-kit';
import { Header, Hero, Stats, Features, Pricing, CTA, Footer } from '../ui';
import { CampaignBanner } from '../campaign';

export function meta() {
  return [
    { title: 'StockKart - ERP and POS Software for Shops and Businesses' },
    {
      name: 'description',
      content:
        'Billing, stock, purchases, GST, accounting and staff in one place. ERP and POS software for shops and businesses in India.',
    },
  ];
}

export default function LandingPage() {
  return (
    <Box display="flex" flexDirection="column" minHeight="screen">
      <Header banner={<CampaignBanner />} />
      <Box as="main" flex="1">
        <FormKeyboardNavScope>
          <Hero />
          <Stats />
          <Features />
          <Pricing />
          <CTA />
        </FormKeyboardNavScope>
      </Box>
      <Footer />
    </Box>
  );
}
