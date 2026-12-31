import { ExpiredStaffPanel } from '@inventory-platform/hr';
import { PlanStatusPage, useShopEntitlementsQuery } from '@inventory-platform/plan';

export { meta } from '@inventory-platform/plan/routes/plan-status';

/** core/hr's panel with the staff count from core/plan, which must not import each other. */
function ExpiredStaff() {
  const { data, refetch } = useShopEntitlementsQuery();
  return <ExpiredStaffPanel staffCount={data?.staffCount} onStaffLeft={() => void refetch()} />;
}

/** My Plan. The page renders the panel, and so loads the staff, only for an expired HR shop. */
export default function PlanStatusRoute() {
  return <PlanStatusPage expiredStaffPanel={<ExpiredStaff />} />;
}
