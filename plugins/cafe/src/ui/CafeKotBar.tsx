import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SellActionSlotProps } from '@inventory-platform/routing';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Inline,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import {
  appendTickets,
  punchFailedNotice,
  punchedNotice,
  resumeFailedNotice,
  resumedNotice,
  withTicketState,
  type KotTicketView,
  type PunchNotice,
} from '../lib/kotBarState';
import { printKot } from '../lib/printKot';
import { createPrintQueue } from '../lib/printQueue';
import { readParkedAttempt } from '../lib/punchKeyStore';
import { useBillKotsQuery, usePunchMutation, type PunchVariables } from '../queries/hooks';
import type { CafeKot } from '../types/kot';
import { KotTicketStrip } from './KotTicketStrip';

/**
 * Print KOT for the cafe Sell screen.
 *
 * Mounted through `VerticalPlugin.sellActions` (see `plugins/cafe/src/index.ts`), so
 * `core/product`'s Sell screen never imports this package — `type:core` may not depend
 * on `type:plugin`.
 *
 * The button punches the open cart; the server derives the delta and answers with the
 * tickets it created, so the request says only whether the round is take away. Printing
 * starts only once the punch has resolved: a ticket on paper that the server never recorded
 * is worse than no ticket at all.
 */
export function CafeKotBar({
  purchaseId,
  disabled = false,
  flushSaves,
  cancellationOnly = false,
  onSent,
}: SellActionSlotProps) {
  const [tickets, setTickets] = useState<KotTicketView[]>([]);
  const [notice, setNotice] = useState<PunchNotice | null>(null);
  const punch = usePunchMutation(purchaseId ?? '');
  const billKots = useBillKotsQuery(purchaseId ?? null);
  /**
   * An unsettled press fixes the type: its key replays that round, so a tick changed now would be
   * ignored without a word. Read on every render, because the store changes as a press settles.
   */
  const parked = readParkedAttempt<PunchVariables>(purchaseId ?? '');
  const [takeAway, setTakeAway] = useState(parked?.variables?.orderType === 'TAKE_AWAY');
  /** Rounds this bill sent before the bar mounted, so a lost slip can still be reprinted. */
  const earlier = useMemo(() => {
    const shown = new Set(tickets.map((ticket) => ticket.kot.kotId));
    return (billKots.data ?? []).filter((kot) => !shown.has(kot.kotId));
  }, [billKots.data, tickets]);

  /**
   * The listener is a bare `setState` and stays that way. `createPrintQueue` calls it
   * from inside its drain loop; anything that can throw here escapes as an unhandled
   * rejection and printing stops for every remaining ticket, silently.
   */
  const queue = useMemo(
    () =>
      createPrintQueue(
        (kotId) => printKot(kotId),
        (kotId, state) => setTickets((current) => withTicketState(current, kotId, state)),
      ),
    [],
  );

  /**
   * One press, one round.
   *
   * `punch.isPending` disables the button, but only after React has re-rendered; a double
   * click, a keyboard repeat, or a second tap on a slow connection can land inside that
   * window. This ref is set synchronously before the request goes out and cleared only once
   * it has settled, so the second press finds it set no matter how slow the network is. The
   * key the request carries is parked in `sessionStorage` regardless (see
   * `useIdempotentMutation`), so even a press the guard cannot see is replayed by the server
   * rather than cooked twice.
   */
  const inFlightRef = useRef(false);

  /**
   * Every kotId this bar has already put on the print queue.
   *
   * `createPrintQueue` releases an id once its ticket settles, so a ticket the server
   * replays — a resume, or a retried punch answered from its idempotency record — would
   * otherwise reach the printer a second time. The second slip carries the same KOT number
   * and is NOT stamped REPRINT (only `/reprint` stamps), which is precisely what a cook reads
   * as a second order. One set decides both the strip and the queue: a ticket the strip does
   * not add is a ticket the queue does not get.
   *
   * A ref, not the `tickets` state: the decision is made inside an async handler, where a
   * state snapshot from an earlier render would be stale.
   */
  const queuedKotIdsRef = useRef<Set<string>>(new Set());

  const takeFresh = useCallback(
    (punched: CafeKot[]): CafeKot[] => {
      const fresh = punched.filter((kot) => !queuedKotIdsRef.current.has(kot.kotId));
      fresh.forEach((kot) => queuedKotIdsRef.current.add(kot.kotId));
      setTickets((current) => appendTickets(current, fresh));
      // Only the first: see `appendTickets`. The rest are READY and print from their own row.
      if (fresh.length > 0) queue.enqueue(fresh[0].kotId);
      return fresh;
      // `queue` is created once per mount and never changes identity.
    },
    [queue],
  );

  const handlePunch = useCallback(async () => {
    // `isPending` already disables the button; this guard covers a keyboard or
    // double-click event that lands before React has re-rendered the disabled state.
    if (inFlightRef.current || punch.isPending || !purchaseId) return;
    inFlightRef.current = true;
    setNotice(null);
    try {
      if (flushSaves && !(await flushSaves())) return;
      const punched = await punch.mutateAsync({ orderType: takeAway ? 'TAKE_AWAY' : 'DINE_IN' });
      setNotice(punchedNotice(punched));
      takeFresh(punched);
      onSent?.();
    } catch (error) {
      setNotice(punchFailedNotice(error));
    } finally {
      inFlightRef.current = false;
    }
  }, [punch, purchaseId, takeAway, takeFresh, flushSaves, onSent]);

  /**
   * A punch whose response never arrived leaves its key parked in `sessionStorage`, and
   * without this nothing would ever read it back.
   *
   * The server records the punch and creates the tickets before the client hears anything,
   * so a cashier whose connection dropped mid-press finds a cart the kitchen already has:
   * pressing Print KOT again correctly creates nothing ("Nothing new to send"), while the
   * tickets exist and no paper ever came out. Replaying the parked key instead makes the
   * server hand those same tickets back, and they print like any other.
   *
   * Scoped to this cart, which is the only scope this bar has: `VerticalSellActions` keys the
   * slot by `purchaseId`, so switching carts or opening a quotation remounts it and the
   * newly selected cart's stranded round is picked up in turn. No cart is skipped because a
   * different one was stranded first.
   *
   * Once per cart per mount: a resume that keeps failing must not become a loop.
   */
  const resumedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!purchaseId || resumedForRef.current === purchaseId) return;
    resumedForRef.current = purchaseId;
    const lost = readParkedAttempt<PunchVariables>(purchaseId);
    if (!lost) return;
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    void (async () => {
      try {
        // A replay, not a second round: `useIdempotentMutation` picks the parked key back up
        // out of `sessionStorage`, and the server answers a key it has already seen with the
        // tickets it made for it.
        const punched = await punch.mutateAsync(lost.variables ?? { orderType: 'DINE_IN' });
        setNotice(resumedNotice(takeFresh(punched).length));
      } catch (error) {
        setNotice(resumeFailedNotice(error));
      } finally {
        inFlightRef.current = false;
      }
    })();
  }, [purchaseId, punch, takeFresh]);

  const handleRetry = useCallback(
    (kotId: string) => {
      queue.enqueue(kotId);
    },
    [queue],
  );

  return (
    <Stack gap="sm" width="full">
      {/* px: the row sits flush against the order column's edges without it, so the caption
          starts on the border and the button ends on it. */}
      <Box px="md" py="xs" width="full">
        {/* Wraps: a long button label must not run out of the order column. */}
        <Inline justify="between" align="center" gap="sm" width="full" flexWrap>
          {/* Short enough to sit on one line beside the button in the order column, which is
              narrow. The long form wrapped onto two lines and crowded the button. */}
          <Text variant="caption" color="secondary">
            {cancellationOnly ? 'Cancellation not sent yet' : 'Only new items are sent'}
          </Text>
          <Inline align="center" gap="sm" flexWrap>
            <Checkbox
              label="Take away"
              className={productChrome.nowrap}
              checked={takeAway}
              onChange={(e) => setTakeAway(e.target.checked)}
              disabled={disabled || punch.isPending || !purchaseId || parked !== null}
            />
            <Button
              type="button"
              variant="solid"
              className={productChrome.nowrap}
              onClick={() => void handlePunch()}
              disabled={disabled || punch.isPending || !purchaseId}
            >
              {punch.isPending ? 'Sending…' : cancellationOnly ? 'Send cancellation' : 'Print KOT'}
            </Button>
          </Inline>
        </Inline>
      </Box>
      {/* Same inset as the cart lines and tickets, so every box in the column is one width. */}
      {notice ? (
        <Box px="md" width="full">
          <Alert variant={notice.tone} role={notice.tone === 'danger' ? 'alert' : 'status'}>
            {notice.text}
          </Alert>
        </Box>
      ) : null}
      {tickets.length > 0 || earlier.length > 0 ? (
        <Box px="md" width="full">
          <KotTicketStrip tickets={tickets} earlier={earlier} onRetry={handleRetry} />
        </Box>
      ) : null}
    </Stack>
  );
}

export default CafeKotBar;
