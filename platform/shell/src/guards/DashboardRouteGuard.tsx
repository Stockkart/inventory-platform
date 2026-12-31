import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { apiClient } from '@inventory-platform/api-client';
import {
  isShopPlanExpired,
  shopSchemaCacheKey,
  useAuthStore,
  useIsHrShop,
  usePlanStatusStore,
  useVerticalSchemaStore,
  useShopAccessStore,
} from '@inventory-platform/session';
import { isWorkerRole } from '@inventory-platform/access';
import { CenteredLoader } from '@inventory-platform/ui-kit';
import { WORKER_HOME_PATH, canAccessDashboardPath } from '../lib/accessNav';
import { hrShopHome, isHrShopPath } from '../lib/hrShop';
import { ShopRequestsEndedContext } from '../lib/shopRequestsEnded';
import { NotInShopPage } from '../lib/NotInShopPage';
import { loginReturnPath } from '../lib/loginReturnPath';
import {
  EXPIRED_HOME_PATH,
  mustLeaveForPlanStatus,
  PLAN_STATUS_PATH,
} from '../lib/planExpiryRedirect';

export type DashboardRouteGuardState = {
  isReady: boolean;
  blockingContent: ReactNode | null;
  /** Set for a worker, whose page is not held for the shop type (`ShopRequestsEndedContext`). */
  shopRequestsEnded?: boolean;
};

/** Which of a shop's first requests have ended, however they ended. */
const NOTHING_ENDED = {
  shopId: null as string | null,
  planStatus: false,
  access: false,
  schema: false,
};

function isWorkerHomePath(pathname: string): boolean {
  return pathname === WORKER_HOME_PATH || pathname.startsWith(`${WORKER_HOME_PATH}/`);
}

/**
 * Session, plan expiry, and shop-access bootstrap for dashboard routes. A path whose plan feature
 * is off is not redirected here: `DashboardLayout` shows the upgrade screen in its place.
 *
 * A WORKER login (worker-app R2.2) is sent straight to My HR. With no shop, or when
 * `/shops/me/access` fails or names no linked employee, it sees the "not part of a shop yet" page
 * and nothing else; the plan-expiry redirect does not apply to it (the backend decides what a worker's own pages may answer while the shop's plan is expired).
 *
 * Nothing renders until the shop's business type is known, so an HR-only shop never flashes the
 * full menu: from the plan status, else from the shop schema, else (both failed) the shop is
 * treated as a normal one. An HR-only shop is sent from every page outside its few to its HR home.
 */
export function useDashboardRouteGuard(): DashboardRouteGuardState {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isLoading, user, token, fetchCurrentUser } = useAuthStore();
  const isWorker = isAuthenticated && isWorkerRole(user?.role);
  const fetchPlanStatus = usePlanStatusStore((s) => s.fetchPlanStatus);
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
  const shopSchema = useVerticalSchemaStore((s) =>
    user?.shopId ? s.shopSchemaByKey[shopSchemaCacheKey(user.shopId, 'regular')] : undefined,
  );
  // Kept here and not read from the stores' `loading`/`error`: those are shared by all shops and
  // start as "not loading".
  const [endedRequests, setEnded] = useState(NOTHING_ENDED);
  const ended = endedRequests.shopId === user?.shopId ? endedRequests : NOTHING_ENDED;
  const verticalPending =
    !isWorker && !planStatus && !(ended.planStatus && (shopSchema || ended.schema));
  const isHr = useIsHrShop();
  const leaveForHrHome =
    isAuthenticated &&
    !isWorker &&
    Boolean(user?.shopId) &&
    !verticalPending &&
    isHr &&
    !leaveForPlanStatus &&
    !isHrShopPath(location.pathname);
  const accessKnown = Boolean(shopAccess) || ended.access;
  const hasCheckedAuth = useRef(false);
  const isCheckingRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !user?.shopId) {
      return;
    }
    // The stores ask about the api-client's shop. AuthInitializer sets it too, but only after this
    // effect; without it these calls would do nothing and the shop would pass for a normal one.
    apiClient.setShopId(user.shopId);
    let current = true;
    setEnded({ ...NOTHING_ENDED, shopId: user.shopId });
    const end = (request: 'planStatus' | 'access' | 'schema') => () => {
      if (current) setEnded((prev) => ({ ...prev, [request]: true }));
    };
    // Shared: on a reload the guard mounts twice (the page goes through /login while it hydrates).
    void fetchPlanStatus({ force: true, reuseRecent: true }).finally(end('planStatus'));
    void fetchAccess({ force: true }).finally(end('access'));
    void fetchShopSchema().finally(end('schema'));
    return () => {
      // Another shop: late answers for this one no longer count.
      current = false;
    };
  }, [isAuthenticated, user?.shopId, fetchPlanStatus, fetchAccess, fetchShopSchema]);

  // While a plan is expired the API refuses shop access and the shop schema (402). When the shop
  // renews, ask again, or the menu stays without the pages access opens. Expiry counts only once
  // this visit's plan status has ended: before that it may be left from an earlier visit, and the
  // requests above already cover it.
  const wasExpired = useRef(false);
  useEffect(() => {
    const shopId = isAuthenticated && ended.planStatus ? user?.shopId : null;
    if (shopId && !planExpired && wasExpired.current) {
      const endAccess = (access: boolean) =>
        setEnded((prev) => (prev.shopId === shopId ? { ...prev, access } : prev));
      // Not known again until answered, so an HR shop's way home waits for it.
      endAccess(false);
      void fetchAccess({ force: true }).finally(() => endAccess(true));
      void fetchShopSchema();
    }
    wasExpired.current = Boolean(shopId) && planExpired;
  }, [isAuthenticated, ended.planStatus, planExpired, user?.shopId, fetchAccess, fetchShopSchema]);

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
    // The redirect to My Plan below decides first; this one only follows if My Plan is refused.
    if (leaveForPlanStatus) {
      return;
    }
    if (!canAccessDashboardPath(location.pathname, shopAccess, user.role)) {
      const shopHome = isHr ? hrShopHome(shopAccess) : '/dashboard';
      const home = planExpired ? EXPIRED_HOME_PATH : shopHome;
      navigate(isWorker ? WORKER_HOME_PATH : home, { replace: true });
    }
  }, [
    isAuthenticated,
    isWorker,
    isHr,
    planExpired,
    leaveForPlanStatus,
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
    if (leaveForHrHome && accessKnown) {
      navigate(hrShopHome(shopAccess), { replace: true });
    }
  }, [leaveForHrHome, accessKnown, shopAccess, location.key, navigate]);

  // An expired shop's screens are not rendered on the way to My Plan: each would ask the API,
  // be refused, and show its own error.
  if (
    isLoading ||
    (token && !hasCheckedAuth.current && !isAuthenticated) ||
    (isAuthenticated && user?.shopId && verticalPending) ||
    leaveForPlanStatus ||
    leaveForHrHome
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
      // The redirect effect above is about to move to My HR.
      return {
        isReady: false,
        blockingContent: <CenteredLoader fill minHeight="100dvh" label="Loading…" />,
      };
    }
    return {
      isReady: true,
      blockingContent: null,
      shopRequestsEnded: ended.planStatus && ended.schema,
    };
  }

  if (isAuthenticated && user && !user.shopId) {
    return { isReady: false, blockingContent: null };
  }

  return { isReady: true, blockingContent: null };
}

interface DashboardRouteGuardProps {
  children: ReactNode;
}

export function DashboardRouteGuard({ children }: DashboardRouteGuardProps) {
  const { isReady, blockingContent, shopRequestsEnded = false } = useDashboardRouteGuard();
  if (blockingContent) {
    return blockingContent;
  }
  if (!isReady) {
    return null;
  }
  return (
    <ShopRequestsEndedContext.Provider value={shopRequestsEnded}>
      {children}
    </ShopRequestsEndedContext.Provider>
  );
}
