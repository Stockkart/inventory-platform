import { useEffect, useRef, type ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router';
import {
  isShopPlanExpired,
  useAuthStore,
  usePlanStatusStore,
  useVerticalSchemaStore,
  useShopAccessStore,
} from '@inventory-platform/session';
import {
  isPlanFeatureEnabled,
  isWorkerRole,
  type PlanEntitlementsView,
} from '@inventory-platform/access';
import type { DashboardMenuGroup } from '@inventory-platform/routing';
import { CenteredLoader } from '@inventory-platform/ui-kit';
import { WORKER_HOME_PATH, canAccessDashboardPath } from '../lib/accessNav';
import { NotInShopPage } from '../lib/NotInShopPage';
import { loginReturnPath } from '../lib/loginReturnPath';
import { planFeatureForPath } from '../lib/planEntitlementNav';
import { mustLeaveForPlanStatus, PLAN_STATUS_PATH } from '../lib/planExpiryRedirect';

export type DashboardRouteGuardState = {
  isReady: boolean;
  blockingContent: ReactNode | null;
};

function isWorkerHomePath(pathname: string): boolean {
  return pathname === WORKER_HOME_PATH || pathname.startsWith(`${WORKER_HOME_PATH}/`);
}

/**
 * Session, plan expiry, and shop-access bootstrap for dashboard routes. `menuGroups` is the
 * dashboard nav; its items' `requiresFeature` decides which paths need a plan feature.
 * `planEntitlements` comes from the app layer; while it is unknown every path is allowed.
 *
 * A WORKER login (worker-app R2.2) is sent straight to My HR. With no shop, or when
 * `/shops/me/access` fails or names no linked employee, it sees the "not part of a shop yet" page
 * and nothing else; the plan-expiry redirect and the plan-feature check do not apply to it (the
 * backend decides what a worker's own pages may answer while the shop's plan is expired).
 */
export function useDashboardRouteGuard(
  menuGroups: DashboardMenuGroup[],
  planEntitlements: PlanEntitlementsView | null | undefined,
): DashboardRouteGuardState {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isLoading, user, token, fetchCurrentUser } = useAuthStore();
  const isWorker = isAuthenticated && isWorkerRole(user?.role);
  const fetchPlanStatus = usePlanStatusStore((s) => s.fetchPlanStatus);
  const planStatusLoading = usePlanStatusStore((s) => s.loading);
  const planStatus = usePlanStatusStore((s) =>
    user?.shopId ? s.byShopId[user.shopId] : undefined,
  );
  // From the plan status or from any call the API refused as plan-expired (AuthInitializer).
  const planExpired = usePlanStatusStore((s) => isShopPlanExpired(s, user?.shopId));
  const leaveForPlanStatus =
    isAuthenticated &&
    !isWorker &&
    Boolean(user?.shopId) &&
    mustLeaveForPlanStatus(location.pathname, planExpired);
  const shopAccess = useShopAccessStore((s) =>
    user?.shopId ? s.byShopId[user.shopId] : undefined,
  );
  const accessLoading = useShopAccessStore((s) => s.loading);
  const accessError = useShopAccessStore((s) => s.error);
  const fetchAccess = useShopAccessStore((s) => s.fetchAccess);
  const fetchShopSchema = useVerticalSchemaStore((s) => s.fetchShopSchema);
  const hasCheckedAuth = useRef(false);
  const isCheckingRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !user?.shopId) {
      return;
    }
    void fetchPlanStatus({ force: true });
    void fetchAccess({ force: true });
    void fetchShopSchema();
  }, [isAuthenticated, user?.shopId, fetchPlanStatus, fetchAccess, fetchShopSchema]);

  // WORKER: every dashboard path other than My HR goes to My HR (R2.2), before access has loaded.
  useEffect(() => {
    if (!isWorker || isWorkerHomePath(location.pathname)) {
      return;
    }
    navigate(WORKER_HOME_PATH, { replace: true });
  }, [isWorker, location.pathname, navigate]);

  useEffect(() => {
    if (!isAuthenticated || !user?.shopId || accessLoading || !shopAccess) {
      return;
    }
    if (!canAccessDashboardPath(location.pathname, shopAccess, user.role)) {
      navigate(isWorker ? WORKER_HOME_PATH : '/dashboard', { replace: true });
    }
  }, [
    isAuthenticated,
    isWorker,
    user?.shopId,
    user?.role,
    accessLoading,
    shopAccess,
    location.pathname,
    navigate,
  ]);

  useEffect(() => {
    if (isAuthenticated) {
      hasCheckedAuth.current = false;
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const checkAuth = async () => {
      if (isCheckingRef.current) {
        return;
      }

      if (isLoading) {
        return;
      }

      if (!isAuthenticated) {
        if (token && !hasCheckedAuth.current) {
          isCheckingRef.current = true;
          hasCheckedAuth.current = true;
          try {
            await fetchCurrentUser();
          } catch {
            hasCheckedAuth.current = false;
            navigate('/login', {
              state: {
                from: loginReturnPath({ pathname: location.pathname, search: location.search }),
              },
              replace: true,
            });
          } finally {
            isCheckingRef.current = false;
          }
        } else if (!token) {
          navigate('/login', {
            state: {
              from: loginReturnPath({ pathname: location.pathname, search: location.search }),
            },
            replace: true,
          });
        }
      } else if (isAuthenticated && user && !user.shopId && !isWorkerRole(user.role)) {
        // A worker with no shop stays here and sees the "not part of a shop yet" page (R2.2);
        // shop selection (create a shop, ask for a staff role) is for staff logins only.
        navigate('/shop-selection', { replace: true });
      }
    };

    void checkAuth();
  }, [
    isAuthenticated,
    isLoading,
    user,
    token,
    navigate,
    fetchCurrentUser,
    location.pathname,
    location.search,
  ]);

  // Runs again after every navigation (`location.key`), so a redirect that another navigation
  // cancelled (a click while My Plan's code is still downloading) is sent again, not lost.
  useEffect(() => {
    if (leaveForPlanStatus) {
      navigate(PLAN_STATUS_PATH, { replace: true });
    }
  }, [leaveForPlanStatus, location.key, navigate]);

  useEffect(() => {
    if (!isAuthenticated || !user?.shopId || planStatusLoading || planExpired || isWorker) {
      return;
    }
    const feature = planFeatureForPath(menuGroups, location.pathname);
    if (feature && !isPlanFeatureEnabled(planEntitlements, feature)) {
      navigate(`${PLAN_STATUS_PATH}?locked=${feature}`, { replace: true });
    }
  }, [
    menuGroups,
    planEntitlements,
    isAuthenticated,
    isWorker,
    user?.shopId,
    planExpired,
    planStatusLoading,
    location.pathname,
    navigate,
  ]);

  // An expired shop's screens are not rendered on the way to My Plan: each would ask the API,
  // be refused, and show its own error.
  if (
    isLoading ||
    (token && !hasCheckedAuth.current && !isAuthenticated) ||
    (isAuthenticated && user?.shopId && planStatusLoading && !planStatus) ||
    leaveForPlanStatus
  ) {
    return {
      isReady: false,
      blockingContent: <CenteredLoader fill minHeight="100dvh" label="Loading…" />,
    };
  }

  if (!isAuthenticated && !token) {
    return { isReady: false, blockingContent: null };
  }

  if (isWorker && user) {
    // No shop: there is no access to fetch, so the page is the answer.
    if (!user.shopId) {
      return { isReady: false, blockingContent: <NotInShopPage /> };
    }
    if (!shopAccess) {
      if (accessLoading || !accessError) {
        return {
          isReady: false,
          blockingContent: <CenteredLoader fill minHeight="100dvh" label="Loading…" />,
        };
      }
      // `/shops/me/access` failed: nothing of the dashboard can be shown.
      return { isReady: false, blockingContent: <NotInShopPage /> };
    }
    if (!shopAccess.hr?.employeeId) {
      return { isReady: false, blockingContent: <NotInShopPage /> };
    }
    if (!isWorkerHomePath(location.pathname)) {
      // The redirect effect above is about to move to My HR; render nothing meanwhile.
      return { isReady: false, blockingContent: null };
    }
    return { isReady: true, blockingContent: null };
  }

  if (isAuthenticated && user && !user.shopId) {
    return { isReady: false, blockingContent: null };
  }

  return { isReady: true, blockingContent: null };
}

interface DashboardRouteGuardProps {
  /** Dashboard nav, for the plan feature each path needs. */
  menuGroups: DashboardMenuGroup[];
  /** The shop's plan entitlements, loaded by the app layer. Unknown allows every path. */
  planEntitlements?: PlanEntitlementsView | null;
  children: ReactNode;
}

export function DashboardRouteGuard({
  menuGroups,
  planEntitlements,
  children,
}: DashboardRouteGuardProps) {
  const { isReady, blockingContent } = useDashboardRouteGuard(menuGroups, planEntitlements);
  if (blockingContent) {
    return blockingContent;
  }
  if (!isReady) {
    return null;
  }
  return children;
}
