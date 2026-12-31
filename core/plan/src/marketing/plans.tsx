import { Link as RouterLink, Navigate, useNavigate } from 'react-router';
import { usePlansQuery } from '../queries/hooks';
import { FormKeyboardNavScope } from '@inventory-platform/routing';
import { PlanGrid, PlanComparisonTable, Header, Footer } from '../ui';
import { CampaignBanner } from '../campaign';
import { PLAN_STATUS_PATH } from '../checkout';
import { useAuthStore, useIsHrShop } from '@inventory-platform/session';
import { Alert, Box, CenteredLoader, Stack, Text, surfaceChrome } from '@inventory-platform/ui-kit';

export function meta() {
  return [
    { title: 'Plans & Pricing - StockKart' },
    {
      name: 'description',
      content: 'View all plans and choose the right one for your business.',
    },
  ];
}

export default function PlansPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const hrShop = useIsHrShop();
  const {
    data: plans = [],
    isPending: loading,
    error: queryError,
  } = usePlansQuery({ enabled: !hrShop });
  const error = queryError ? queryError.message || 'Failed to load plans' : null;

  const handleSelectPlan = (plan: { id: string }) => {
    if (isAuthenticated) {
      navigate(`/dashboard/plan-payment?planId=${plan.id}`);
    } else {
      navigate('/signup');
    }
  };

  // These plans are not for an HR shop; its own are on My Plan.
  if (hrShop) return <Navigate to={PLAN_STATUS_PATH} replace />;

  return (
    <Box bg="canvas" display="flex" flexDirection="column" minHeight="screen">
      <Header banner={<CampaignBanner />} />
      <Box as="main" flex="1" className={surfaceChrome.planPageMain}>
        <FormKeyboardNavScope>
          <RouterLink to="/">
            <Text color="secondary">← Back to home</Text>
          </RouterLink>
          <Stack gap="xl" maxWidth="lg" mx="auto">
            <Stack gap="sm" align="center">
              <Text as="h1" variant="heading1" align="center">
                All Plans & Pricing
              </Text>
              <Text color="secondary" align="center">
                Choose the plan that fits your business needs
              </Text>
            </Stack>

            {loading ? <CenteredLoader label="Loading plans..." /> : null}

            {error ? <Alert variant="danger">{error}</Alert> : null}

            {!loading && !error ? <PlanComparisonTable plans={plans} /> : null}

            {!loading && !error && plans.length > 0 ? (
              <PlanGrid
                plans={plans}
                onSelectPlan={handleSelectPlan}
                ctaLabel={isAuthenticated ? 'Select Plan' : 'Get Started'}
                showTrialBadge
              />
            ) : null}
          </Stack>
        </FormKeyboardNavScope>
      </Box>
      <Footer />
    </Box>
  );
}
