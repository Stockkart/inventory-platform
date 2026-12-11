import { Circle, CircleCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Box,
  Button,
  Card,
  CardBody,
  Icon,
  Inline,
  ProgressBar,
  Stack,
  Text,
  VisuallyHidden,
} from '@inventory-platform/ui-kit';
import { useAuthStore, useShopAccessStore } from '@inventory-platform/session';
import type { GettingStartedStatus } from '@inventory-platform/shell/types';
import { gettingStartedApi } from '../api/gettingStarted.api';

/** The id saved on the owner's account once this shop's card is finished or dismissed. */
export function getStartedGuideId(shopId: string): string {
  return `get-started.${shopId}`;
}

/** How long an answer is reused by the card mounting again (the dashboard mounts its page more than once while it starts). */
export const GET_STARTED_REUSE_MS = 3000;

/** The last request for a shop, shared while on its way and for a moment after. */
let recent: {
  shopId: string;
  promise: Promise<GettingStartedStatus>;
  settledAt: number | null;
} | null = null;

function loadStatus(shopId: string): Promise<GettingStartedStatus> {
  if (
    recent?.shopId === shopId &&
    (recent.settledAt === null || Date.now() - recent.settledAt < GET_STARTED_REUSE_MS)
  ) {
    return recent.promise;
  }
  const entry: NonNullable<typeof recent> = {
    shopId,
    promise: gettingStartedApi.getStatus(),
    settledAt: null,
  };
  entry.promise.then(
    () => {
      entry.settledAt = Date.now();
    },
    () => {
      // a failure is not kept: the next visit asks again
      if (recent === entry) recent = null;
    },
  );
  recent = entry;
  return entry.promise;
}

/** Test helper. */
export function resetGetStartedCardForTests() {
  recent = null;
}

interface Row {
  key: keyof GettingStartedStatus;
  label: string;
  hint: string;
  action: string;
  path: string;
}

function rowsFor(sellPath: string): Row[] {
  return [
    {
      key: 'hasProduct',
      label: 'Add your first product',
      hint: 'Enter the stock you bought, by hand or from a photo of the bill.',
      action: 'Add product',
      path: '/dashboard/product-entry',
    },
    {
      key: 'hasSale',
      label: 'Make your first sale',
      hint: 'Scan or search an item, take payment and print the bill.',
      action: 'Start selling',
      path: sellPath,
    },
    {
      key: 'invoiceSetUp',
      label: 'Set up your invoice',
      hint: 'Choose what your bills show, and add your logo.',
      action: 'Set up invoice',
      path: '/dashboard/profile?tab=invoice',
    },
    {
      key: 'hasStaff',
      label: 'Add your staff',
      hint: 'Invite the people who work at your counter.',
      action: 'Invite staff',
      path: '/dashboard/invitations',
    },
  ];
}

/**
 * "Get started" on Overview (spec guided-tour R5): the first four things a new shop's owner does,
 * each ticked from real data. Owner only. Once every row is done, or the owner dismisses it, the
 * card's id is saved on the account and nothing is asked of the server again.
 */
export function GetStartedCard({ sellPath }: { sellPath: string }) {
  const navigate = useNavigate();
  const shopId = useAuthStore((s) => s.user?.shopId ?? null);
  const isOwner = useShopAccessStore((s) => (shopId ? s.byShopId[shopId]?.owner === true : false));
  const [loaded, setLoaded] = useState<{ shopId: string; status: GettingStartedStatus } | null>(
    null,
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setLoaded(null);
    setDismissed(false);
    if (!shopId || !isOwner) return;
    const id = getStartedGuideId(shopId);
    const { user, refreshSeenGuides, markGuideSeen } = useAuthStore.getState();
    // Finished or dismissed before: no call at all.
    if (user?.seenGuides?.includes(id)) return;
    let cancelled = false;
    void (async () => {
      // The stored copy of the user can be behind another device; null = not known (older server).
      const seen = await refreshSeenGuides();
      if (cancelled || !seen || seen.includes(id)) return;
      try {
        const status = await loadStatus(shopId);
        if (cancelled) return;
        setLoaded({ shopId, status });
        if (Object.values(status).every(Boolean)) {
          // Shown as done this once; gone from the next visit on.
          void markGuideSeen(id);
        }
      } catch {
        // The card is a help, not a need: say nothing and show nothing.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shopId, isOwner]);

  if (!shopId || !isOwner || dismissed || !loaded || loaded.shopId !== shopId) return null;

  const rows = rowsFor(sellPath);
  const done = rows.filter((row) => loaded.status[row.key]).length;
  const allDone = done === rows.length;

  const dismiss = () => {
    setDismissed(true);
    void useAuthStore.getState().markGuideSeen(getStartedGuideId(shopId));
  };

  return (
    <Card data-guide="get-started">
      <CardBody>
        <Stack gap="md">
          <Inline justify="between" align="start" gap="md">
            <Stack gap="xs">
              <Text as="h2" variant="heading4" weight="semibold">
                {allDone ? 'You are all set' : 'Get started'}
              </Text>
              <Text color="secondary" variant="caption">
                {allDone
                  ? 'Your shop is ready. This list will not show again.'
                  : 'Four steps to get your shop running.'}
              </Text>
            </Stack>
            <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
              {allDone ? 'Close' : 'Dismiss'}
            </Button>
          </Inline>

          <Stack gap="xs">
            <Text variant="caption" weight="semibold">
              {done} of {rows.length} done
            </Text>
            <ProgressBar value={done} max={rows.length} label="Get started progress" />
          </Stack>

          <Stack as="ul" gap="sm" padding="none" margin="none">
            {rows.map((row) => {
              const rowDone = loaded.status[row.key];
              return (
                <Inline
                  as="li"
                  key={row.key}
                  justify="between"
                  align="center"
                  gap="md"
                  padding="sm"
                  border
                  rounded="md"
                  bg="surface"
                  flexWrap
                >
                  <Inline gap="sm" align="center" minWidth="0" flex="1">
                    <Text as="span" color={rowDone ? 'success' : 'muted'} aria-hidden>
                      <Icon icon={rowDone ? CircleCheck : Circle} size="md" />
                    </Text>
                    <Box minWidth="0">
                      <Text weight="semibold">
                        {row.label}
                        <VisuallyHidden>{rowDone ? ' (done)' : ' (not done yet)'}</VisuallyHidden>
                      </Text>
                      <Text color="secondary" variant="caption">
                        {row.hint}
                      </Text>
                    </Box>
                  </Inline>
                  {rowDone ? (
                    <Text variant="caption" color="success" weight="semibold">
                      Done
                    </Text>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(row.path)}
                    >
                      {row.action}
                    </Button>
                  )}
                </Inline>
              );
            })}
          </Stack>
        </Stack>
      </CardBody>
    </Card>
  );
}
