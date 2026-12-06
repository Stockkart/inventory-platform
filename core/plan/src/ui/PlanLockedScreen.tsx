import { useNavigate } from 'react-router';
import { Button, UpgradeLock } from '@inventory-platform/ui-kit';
import { isPlanFeature } from '../entitlements/entitlements';
import { PLAN_STATUS_PATH } from '../checkout/topUp';
import { FEATURE_LABELS } from './planPricing';

export interface PlanLockedScreenProps {
  /** API `PlanFeature` the shop's plan lacks, e.g. `ACCOUNTING`. */
  feature: string;
}

/**
 * Shown by the dashboard in place of a screen the shop's plan does not include. Upgrade opens My
 * Plan with the feature highlighted (`?locked=`).
 */
export function PlanLockedScreen({ feature }: PlanLockedScreenProps) {
  const navigate = useNavigate();
  const featureName = isPlanFeature(feature) ? FEATURE_LABELS[feature] : feature;
  return (
    <UpgradeLock
      featureName={featureName}
      action={
        <Button
          variant="solid"
          onClick={() => navigate(`${PLAN_STATUS_PATH}?locked=${encodeURIComponent(feature)}`)}
        >
          Upgrade plan
        </Button>
      }
    />
  );
}
