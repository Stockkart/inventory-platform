import { useCallback, type ReactNode } from 'react';
import { EXTRA_STAFF_PAYMENT_PATH } from '@inventory-platform/contracts';
import { useIsHrShop } from '@inventory-platform/session';
import { usePageGuide } from '@inventory-platform/routing';
import { PLAN_STATUS_GUIDE_ID, PLAN_STATUS_MARKS, planStatusGuideSteps } from '../lib/pageGuides';
import { useNavigate, useSearchParams } from 'react-router';
import { Check, Lock } from 'lucide-react';
import {
  Alert,
  Badge,
  Box,
  Button,
  CenteredLoader,
  PageHeader,
  Stack,
  Text,
  surfaceChrome,
  cn,
} from '@inventory-platform/ui-kit';
import { PlanGrid } from '../ui/PlanGrid';
import { AddOnTopUpSection } from '../ui/AddOnTopUpSection';
import { addOnOnlyPaymentPath, canBuyAddOnsAlone, type AddOnOnlyIntent } from '../checkout';
import { formatPlanDate } from '../ui/planDate';
import { COMING_SOON_FEATURES, FEATURE_LABELS, formatRupees } from '../ui/planPricing';
import { trialLabel } from '../ui/trialLabel';
import { boughtScansLeftLabel, isPlanFeature, splitFeatures, usageOfLimit } from '../entitlements';
import { CampaignBanner } from '../campaign';
import type { PlanFeature, PlanResponse } from '@inventory-platform/plan/types';
import {
  useShopEntitlementsQuery,
  useShopPlansQuery,
  useShopPlanStatusQuery,
} from '../queries/hooks';

export interface PlanStatusPageProps {
  /** Lets an HR shop whose plan or trial has ended mark staff as left; `plugins/registry` fills it. */
  expiredStaffPanel?: ReactNode;
}

export function PlanStatusPage({ expiredStaffPanel }: PlanStatusPageProps) {
  const navigate = useNavigate();
  const {
    data: status,
    isLoading: statusLoading,
    isError: statusError,
    error: statusErr,
  } = useShopPlanStatusQuery();
  const { data: plans = [] } = useShopPlansQuery();
  const hrShop = useIsHrShop();
  const [searchParams] = useSearchParams();
  const lockedParam = searchParams.get('locked');
  const lockedFeature = isPlanFeature(lockedParam) ? lockedParam : null;
  // Seat and OCR usage change between visits, so this page always refetches on arrival.
  const { data: entitlements } = useShopEntitlementsQuery({ refetchOnMount: 'always' });

  const handleSelectPlan = useCallback(
    (plan: PlanResponse) => {
      navigate(`/dashboard/plan-payment?planId=${plan.id}`);
    },
    [navigate],
  );

  const handleBuyAddOn = useCallback(
    (intent: AddOnOnlyIntent) => {
      navigate(addOnOnlyPaymentPath(intent));
    },
    [navigate],
  );

  usePageGuide({
    id: PLAN_STATUS_GUIDE_ID,
    steps: planStatusGuideSteps(hrShop),
    ready: Boolean(status) && Boolean(entitlements),
  });

  if (statusLoading) {
    return (
      <Stack gap="md" width="full" maxWidth="xl" mx="auto">
        <CenteredLoader label="Loading plan status..." />
      </Stack>
    );
  }

  if (statusError && !status) {
    return (
      <Stack gap="md" width="full" maxWidth="xl" mx="auto">
        <Alert variant="danger">
          {statusErr instanceof Error ? statusErr.message : 'Failed to load plan status'}
        </Alert>
      </Stack>
    );
  }

  if (!status) {
    return null;
  }

  const planName = status.trial ? 'Free trial' : status.plan?.planName ?? 'No active plan';
  const planStateLabel = status.trial
    ? status.trialExpired
      ? 'Trial ended'
      : 'Trial'
    : status.planExpired
    ? 'Expired'
    : 'Active';
  const renewLabel = status.trial || status.planExpired ? 'Expires' : 'Renews';

  const usageItems: {
    label: string;
    value: string;
    danger: boolean;
    comingSoon?: boolean;
    hint?: string | null;
    buyStaff?: boolean;
  }[] = [];
  if (!hrShop) {
    usageItems.push(
      {
        label: 'Billing amount',
        value: formatRupees(status.currentUsage?.billingAmountUsed ?? 0),
        danger: status.billingLimitReached,
      },
      {
        label: 'Bills',
        value: String(status.currentUsage?.billCountUsed ?? 0),
        danger: status.billCountLimitReached,
      },
      {
        label: 'SMS',
        value: String(status.currentUsage?.smsUsed ?? 0),
        danger: status.smsLimitReached,
        comingSoon: true,
      },
      {
        label: 'WhatsApp',
        value: String(status.currentUsage?.whatsappUsed ?? 0),
        danger: status.whatsappLimitReached,
        comingSoon: true,
      },
    );
  }
  // A shop that is not HR, or has no limit, gets nulls.
  if (hrShop && entitlements?.staffLimit != null && entitlements.staffCount != null) {
    const full = entitlements.staffCount >= entitlements.staffLimit;
    usageItems.push({
      label: 'Staff',
      value: `${entitlements.staffCount} of ${entitlements.staffLimit} staff used`,
      danger: full,
      buyStaff: full && canBuyAddOnsAlone(status),
    });
  }
  if (entitlements) {
    usageItems.push({
      label: 'Users',
      value: usageOfLimit(entitlements.userCount, entitlements.userLimit, 'users'),
      danger: entitlements.seatLimitReached === true,
    });
    if (!hrShop) {
      usageItems.push({
        label: 'Invoice scans',
        value: usageOfLimit(entitlements.ocrUsed, entitlements.ocrLimit, 'scans'),
        hint: boughtScansLeftLabel(entitlements.ocrTopUpRemaining),
        danger: entitlements.ocrLimitReached === true,
      });
    }
  }
  const allFeatures = entitlements ? splitFeatures(entitlements) : null;
  // Billing and stock features mean nothing to an HR shop: list only what HR plans sell.
  const sold = (feature: PlanFeature) =>
    !hrShop || [status.plan, ...plans].some((plan) => plan?.features?.includes(feature));
  const features = allFeatures && {
    included: allFeatures.included.filter(sold),
    locked: allFeatures.locked.filter(sold),
  };

  return (
    <Stack gap="md" width="full" maxWidth="xl" mx="auto">
      <PageHeader description="Subscription, monthly usage, and upgrade options." />

      {hrShop ? null : <CampaignBanner className={surfaceChrome.planCampaignStrip} />}

      <Box className={surfaceChrome.planStatusSummary} data-guide={PLAN_STATUS_MARKS.current}>
        <Box className={surfaceChrome.planStatusSummaryMain}>
          <Text as="p" className={surfaceChrome.planStatusEyebrow}>
            Current plan
          </Text>
          <Box className={surfaceChrome.planStatusNameRow}>
            <Text as="h2" className={surfaceChrome.planStatusName}>
              {planName}
            </Text>
            <Badge
              className={cn(
                surfaceChrome.planStatusBadge,
                (status.trialExpired || status.planExpired) && surfaceChrome.planStatusBadgeWarning,
              )}
            >
              {planStateLabel}
            </Badge>
          </Box>
          <Text as="p" className={surfaceChrome.planStatusMeta}>
            {status.trial ? `${trialLabel(status.trialDays)} · ` : null}
            {renewLabel} {formatPlanDate(status.planExpiryDate) ?? '—'}
          </Text>
        </Box>
      </Box>

      {lockedFeature ? (
        <Alert variant="info">
          {FEATURE_LABELS[lockedFeature]} isn&apos;t included in your plan. Upgrade below to unlock
          it.
        </Alert>
      ) : null}

      {status.trialExpired || status.planExpired ? (
        <Alert variant="warning">
          Your {status.trialExpired ? 'trial' : 'subscription'} has ended. Choose a plan below to
          continue.
        </Alert>
      ) : null}

      <Stack gap="sm">
        <Box className={surfaceChrome.planSectionHeader}>
          <Text as="h3" className={surfaceChrome.planSectionTitle}>
            {hrShop ? 'Usage' : "This month's usage"}
          </Text>
        </Box>
        <Box className={surfaceChrome.planUsageGrid} data-guide={PLAN_STATUS_MARKS.usage}>
          {usageItems.map((item) => (
            <Box
              key={item.label}
              className={cn(
                surfaceChrome.planUsageCard,
                item.danger && surfaceChrome.planUsageCardDanger,
              )}
            >
              <Text as="span" className={surfaceChrome.planUsageLabel}>
                {item.label}
                {item.comingSoon ? (
                  <Badge variant="warning" className={surfaceChrome.planComingSoon}>
                    Coming soon
                  </Badge>
                ) : null}
              </Text>
              <Text
                as="span"
                className={cn(
                  surfaceChrome.planUsageValue,
                  item.danger && surfaceChrome.planUsageValueDanger,
                )}
              >
                {item.value}
              </Text>
              {item.hint ? (
                <Text as="span" variant="caption" color="secondary">
                  {item.hint}
                </Text>
              ) : null}
              {item.buyStaff ? (
                <Button
                  type="button"
                  variant="solid"
                  size="sm"
                  onClick={() => navigate(EXTRA_STAFF_PAYMENT_PATH)}
                >
                  Buy extra staff
                </Button>
              ) : null}
            </Box>
          ))}
        </Box>
      </Stack>

      {features ? (
        <Stack gap="sm">
          <Box className={surfaceChrome.planSectionHeader}>
            <Text as="h3" className={surfaceChrome.planSectionTitle}>
              What your plan includes
            </Text>
          </Box>
          <Box className={surfaceChrome.planFeaturePanel} data-guide={PLAN_STATUS_MARKS.features}>
            {features.included.map((feature) => (
              <Box key={feature} className={surfaceChrome.planFeatureItem}>
                <Box as="span" className={surfaceChrome.planFeatureIcon}>
                  <Check size={14} strokeWidth={3} aria-hidden />
                </Box>
                <Text as="span" className={surfaceChrome.planFeatureLabel}>
                  {FEATURE_LABELS[feature]}
                  {COMING_SOON_FEATURES.includes(feature) ? (
                    <Badge variant="warning" className={surfaceChrome.planComingSoon}>
                      Coming soon
                    </Badge>
                  ) : null}
                </Text>
              </Box>
            ))}
            {features.locked.map((feature) => (
              <Box
                key={feature}
                className={cn(
                  surfaceChrome.planFeatureItem,
                  surfaceChrome.planFeatureItemLocked,
                  feature === lockedFeature && surfaceChrome.planFeatureItemHighlight,
                )}
              >
                <Box
                  as="span"
                  className={cn(surfaceChrome.planFeatureIcon, surfaceChrome.planFeatureIconLocked)}
                >
                  <Lock size={12} aria-hidden />
                </Box>
                <Text as="span" className={surfaceChrome.planFeatureLabel}>
                  {FEATURE_LABELS[feature]}
                  {COMING_SOON_FEATURES.includes(feature) ? (
                    <Badge variant="warning" className={surfaceChrome.planComingSoon}>
                      Coming soon
                    </Badge>
                  ) : null}
                </Text>
                <Badge variant={feature === lockedFeature ? 'warning' : 'neutral'}>Upgrade</Badge>
              </Box>
            ))}
          </Box>
        </Stack>
      ) : null}

      {canBuyAddOnsAlone(status) ? (
        <Box data-guide={PLAN_STATUS_MARKS.addons}>
          <AddOnTopUpSection status={status} onBuy={handleBuyAddOn} />
        </Box>
      ) : null}

      {hrShop && (status.planExpired || status.trialExpired) ? expiredStaffPanel : null}

      <Stack gap="sm">
        <Box className={surfaceChrome.planSectionHeader}>
          <Text as="h3" className={surfaceChrome.planSectionTitle}>
            {status.planExpired || status.trialExpired ? 'Choose a plan' : 'Available plans'}
          </Text>
          <Text variant="caption" color="secondary">
            Select a plan to continue to payment.
          </Text>
        </Box>
        <Box data-guide={PLAN_STATUS_MARKS.plans}>
          <PlanGrid
            plans={plans}
            currentPlanId={status.trial ? null : status.planId}
            onSelectPlan={handleSelectPlan}
            ctaLabel={status.planExpired || status.trialExpired ? 'Select plan' : 'Upgrade'}
            showTrialBadge={status.trialAvailable === true}
            planOptions={status.planOptions}
          />
        </Box>
      </Stack>

      {statusError ? (
        <Alert variant="danger">
          {statusErr instanceof Error ? statusErr.message : 'Failed to load plan status'}
        </Alert>
      ) : null}
    </Stack>
  );
}
