import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Smartphone } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { DINE_IN_PATH, TableSellScreen, cartApi } from '@inventory-platform/product';
import {
  Box,
  Button,
  ConfirmDialog,
  Icon,
  Inline,
  ScreenPanel,
  Skeleton,
  Stack,
  Text,
  cn,
  productChrome,
  type DotsMenuItem,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  guestName,
  guestStatus,
  guestTabWord,
  guestTarget,
  isPhoneGuest,
  openBillOf,
  openedFromBoard,
  panelGuest,
  waitingOrders,
} from '../lib/tableBoardView';
import { captainLineText } from '../lib/captains';
import { cafeTableKeys, cafeTableOrderKeys } from '../queries/keys';
import { useServedMutation } from '../queries/tableOrders';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';
import type { TableOrderActions } from './boardActions';
import { CaptainPickerDialog } from './CaptainPicker';
import { PhoneOrderBlock } from './PhoneOrderBlock';

interface OrderPanelProps extends TableOrderActions {
  tableId: string;
  /** The bill named in the address; null for a guest without one, a new guest or a free table. */
  purchaseId: string | null;
  /** The guest named in the address (`guest`): one without an open bill (cafe-dine-in-ux H1). */
  guestId: string | null;
  /** The table on the board; null while the board is still being read (after a reload). */
  table: BoardTable | null;
  /** Every table, to follow a guest who was moved to another one. */
  tables: BoardTable[];
  multiple: boolean;
  /** The shop takes payment before cooking: the table's main button pays, and paying sends. */
  payFirst?: boolean;
  /** The shop takes payment any time: Pay sits beside KOT. */
  payAny?: boolean;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

/**
 * Why dishes cannot be added on this guest's tab (H1); undefined when they can. With one
 * customer per table the API puts a new bill on the guest who holds it, so only a paid bill
 * stops it. With several, a bill opened without one starts another guest, so a guest without an
 * open bill sends the cashier to "+ New guest", or to accepting the phone order first (that
 * makes the guest's bill, as today's KOT press does).
 */
function lockOf(
  session: BoardSession | null,
  multiple: boolean,
  waiting: number,
  shopQr = false,
): string | undefined {
  if (!session || openBillOf(session)) return undefined;
  const name = session.customerName?.trim() || 'This guest';
  // A Shop QR guest has no table to open a new bill at (cafe Shop QR).
  if (shopQr && !(waiting > 0 || session.waitingCount > 0)) {
    return `${name} has no table yet. Assign a table for a new order.`;
  }
  const paidBill = session.billStatus === 'COMPLETED' || session.paidNotServed === true;
  if (paidBill) {
    return multiple
      ? `${name} has paid. For a new order, use + New guest.`
      : `${name} has paid. Mark Served or Free table before a new order.`;
  }
  if (!multiple) return undefined;
  if (waiting > 0 || session.waitingCount > 0) {
    return `Send the phone order to the kitchen first; then add more dishes here.`;
  }
  return `${name} paid on the phone. For more dishes, use + New guest.`;
}

/**
 * A table's order as a large panel over the Dine In board: the Sell screen for one guest, with
 * the guest's phone orders above the bill and a tab per guest (cafe-dine-in-ux Part E, H1–H3).
 * The address carries the open table and guest, so the browser's Back closes the panel and a
 * reload opens it again (E4).
 */
export function OrderPanel({
  tableId,
  purchaseId,
  guestId,
  table,
  tables,
  multiple,
  payFirst = false,
  payAny = false,
  ...actions
}: OrderPanelProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const notify = useNotify;
  const serving = useServedMutation();
  // Another guest, or a new bill at the same table, is a fresh screen.
  const [round, setRound] = useState(0);
  const [freeing, setFreeing] = useState<BoardSession | null>(null);
  const [pickingCaptain, setPickingCaptain] = useState(false);
  const [working, setWorking] = useState(false);
  const board = new URLSearchParams(location.search);

  /** Opened by a tap on the board: step back to that entry. Opened by a link or a reload of one: replace. */
  const close = () => {
    if (openedFromBoard(location.state)) navigate(-1);
    else navigate(DINE_IN_PATH, { replace: true });
  };
  const nextScreen = useRef(false);
  /** Another guest or table in the same panel: one history entry, a fresh screen. */
  const go = (target: { href: string; checkout: boolean }) => {
    if (target.checkout) {
      navigate(target.href);
      return;
    }
    navigate(target.href, { replace: true, preventScrollReset: true, state: location.state });
    // The fresh screen starts once the address names the guest: it reads its bill from there.
    nextScreen.current = true;
  };
  useEffect(() => {
    if (!nextScreen.current) return;
    nextScreen.current = false;
    setRound((n) => n + 1);
  }, [location.search]);
  const stay = (bill?: string) => {
    const next = new URLSearchParams(location.search);
    next.delete('guest');
    if (bill) next.set('purchaseId', bill);
    else next.delete('purchaseId');
    navigate(`${location.pathname}?${next}`, {
      replace: true,
      preventScrollReset: true,
      state: location.state,
    });
  };

  const session = table ? panelGuest(table, { purchaseId, guest: guestId }, multiple) : null;
  const sessionBill = session ? openBillOf(session) : null;
  const sellBill = purchaseId ?? sessionBill;
  const waiting = session ? waitingOrders(actions.orders, session.groupId) : [];
  const locked = lockOf(session, multiple, waiting.length, table?.shopQr === true);

  // Accepting a phone order made the guest's bill: the screen opens on it, so dishes go there.
  const openedWith = useRef<{ round: number; bill: string | null }>({ round, bill: sellBill });
  if (openedWith.current.round !== round) openedWith.current = { round, bill: sellBill };
  useEffect(() => {
    if (!table || !session || purchaseId || !sessionBill || openedWith.current.bill) return;
    go(guestTarget(table, session, multiple, board));
    // `go` and `board` are rebuilt every render; the bill appearing is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionBill]);

  // The guest left this table (moved, merged, freed, paid and served): follow them, else the
  // table's first guest, else back to the board.
  const lastGuest = useRef<string | null>(null);
  useEffect(() => {
    if (session) {
      lastGuest.current = session.groupId;
      return;
    }
    const gone = lastGuest.current;
    if (!gone || !table) return;
    lastGuest.current = null;
    // Picked "+ New guest": the guest is still here.
    if (table.sessions.some((s) => s.groupId === gone)) return;
    const moved = tables.find((t) => t.sessions.some((s) => s.groupId === gone));
    const there = moved?.sessions.find((s) => s.groupId === gone);
    if (moved && there) go(guestTarget(moved, there, multiple, board));
    else if (table.sessions[0]) go(guestTarget(table, table.sessions[0], multiple, board));
    else close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.groupId, table]);

  const run = async (work: () => Promise<void>) => {
    setWorking(true);
    try {
      await work();
    } catch (error) {
      notify.error(errorText(error));
    } finally {
      setWorking(false);
    }
  };

  const busy = actions.busy || working;
  const status = session ? guestStatus(session, waiting, payFirst) : null;
  const name = session ? guestName(session) : '';
  const paidBill = session?.billStatus === 'COMPLETED' || session?.paidNotServed === true;
  const others = table ? table.sessions.filter((s) => s.groupId !== session?.groupId) : [];

  /** Today's Close bill: the payment page of a bill the guest paid in full from the table. */
  const closeBill = (bill: string) =>
    run(async () => {
      if (!table) return;
      if (session?.billStatus !== 'PENDING') {
        await cartApi.updateStatus({ purchaseId: bill, status: 'PENDING', paymentMethod: 'CASH' });
      }
      navigate(
        guestTarget(table, { ...(session as BoardSession), billStatus: 'PENDING' }, multiple).href,
        { state: { purchaseId: bill } },
      );
    });

  // The guest's own lines in the More menu (H3): what the table's panel and cards offered.
  const moreItems: DotsMenuItem[] =
    table && session && status
      ? [
          ...(!paidBill && table.active
            ? [
                {
                  id: 'move-table',
                  label: table.shopQr ? 'Assign table' : 'Move to another table',
                  onSelect: () => actions.onMoveTable(session, table),
                  disabled: busy,
                },
              ]
            : []),
          ...(others.length && !paidBill
            ? [
                {
                  id: 'merge',
                  label: 'Merge into another guest',
                  onSelect: () => actions.onMerge(session, table),
                  disabled: busy,
                },
              ]
            : []),
          ...(status.main?.kind === 'closeBill' && sessionBill
            ? [
                {
                  id: 'close-bill',
                  label: 'Close bill',
                  onSelect: () => void closeBill(sessionBill),
                  disabled: busy,
                },
              ]
            : []),
          ...(status.undoServed
            ? [
                {
                  id: 'unserved',
                  label: 'Not served yet',
                  onSelect: () =>
                    void run(async () => {
                      await serving.mutateAsync({ groupId: session.groupId, undo: true });
                      notify.success(`${table.name}: food is in the kitchen again`);
                    }),
                  disabled: busy,
                },
              ]
            : []),
          ...(status.freeInMenu || status.main?.kind === 'free'
            ? [
                {
                  id: 'free',
                  label: 'Free table',
                  onSelect: () => setFreeing(session),
                  disabled: busy,
                },
              ]
            : waiting.length
            ? [
                {
                  id: 'close-session',
                  label: 'Close session',
                  onSelect: () => actions.onCloseSession(session, table),
                  disabled: busy,
                },
              ]
            : []),
        ]
      : [];

  // A Shop QR guest is shown alone: no other guests, no new guest at a table that is not one.
  const guestTabs =
    table &&
    !table.shopQr &&
    (table.sessions.length > 1 || (multiple && table.active && table.sessions.length)) ? (
      <GuestTabs
        table={table}
        current={session}
        multiple={multiple}
        orders={[...actions.orders, ...actions.cooking, ...actions.delivered]}
        onPick={(s) => go(guestTarget(table, s, multiple, board))}
        onNew={() => {
          const next = new URLSearchParams(location.search);
          next.delete('guest');
          next.delete('purchaseId');
          go({ href: `${location.pathname}?${next}`, checkout: false });
        }}
      />
    ) : undefined;

  const phoneOrders = session ? phoneOrdersOf(session, actions) : [];
  const orderTop =
    session && phoneOrders.length ? (
      <Stack gap="sm" aria-label={`Phone orders of ${name}`} role="region">
        {phoneOrders.map((order) => (
          <PhoneOrderBlock
            key={order.id}
            order={order}
            busy={busy}
            printPending={actions.printPending(order.id)}
            onSharedBill={Boolean(order.purchaseId) && order.purchaseId === session.purchaseId}
            canMove={others.length > 0}
            onAction={actions.onAction}
            onConfirmPayment={actions.onConfirmPayment}
          />
        ))}
      </Stack>
    ) : undefined;

  return (
    <ScreenPanel label={table ? `Order for ${table.name}` : 'Order'}>
      {table ? (
        <TableSellScreen
          table={{
            tableId,
            tableName: table.name,
            multiple,
            ...(payFirst ? { payFirst } : {}),
            ...(payAny ? { payAny } : {}),
          }}
          visit={`${tableId}:${round}`}
          purchaseId={sellBill}
          onBillOpened={stay}
          onLeave={close}
          onNewBill={() => {
            setRound((n) => n + 1);
            stay();
          }}
          onSettled={() => {
            void queryClient.invalidateQueries({ queryKey: cafeTableKeys.board() });
            void queryClient.invalidateQueries({ queryKey: cafeTableOrderKeys.queue() });
          }}
          orderStatus={session ? <GuestFood tableName={table.name} session={session} /> : undefined}
          orderTop={orderTop}
          guestTabs={guestTabs}
          moreItems={moreItems}
          headerExtra={
            session ? (
              // Who serves this guest (cafe-dine-in-ux I5), as on the card; opens the picker.
              <Button
                id="cafe-panel-captain"
                type="button"
                variant="ghost"
                size="sm"
                className={productChrome.cafePanelCaptain}
                aria-haspopup="dialog"
                aria-label={`${captainLineText(session.captainName)}, ${table.name}, ${name}`}
                onClick={() => setPickingCaptain(true)}
              >
                <Text as="span">{captainLineText(session.captainName)}</Text>
              </Button>
            ) : undefined
          }
          addsLocked={locked}
          startOnOrder={Boolean(locked) || waiting.length > 0}
        />
      ) : (
        // The board is still being read: the panel's shape, so nothing jumps when the table lands.
        <Box
          className={cn(productChrome.cafePageShell, productChrome.cafePanelShell)}
          display="flex"
          role="status"
          aria-label="Opening the table"
        >
          <Inline
            gap="sm"
            align="center"
            className={cn(productChrome.cafeTableSellHeader, productChrome.cafePanelHeader)}
          >
            <Button type="button" variant="outline" size="sm" onClick={close}>
              <Icon icon={ArrowLeft} size="sm" />
              Tables
            </Button>
            <Skeleton width="4rem" height="1.5rem" />
          </Inline>
          <Box className={productChrome.cafeSellWorkspace} mt="md" mb="md">
            <Box display="flex" className={productChrome.cafePickerColumn}>
              <Skeleton height="100%" />
            </Box>
            <Box className={productChrome.cafeOrderColumn}>
              <Skeleton height="100%" />
            </Box>
          </Box>
        </Box>
      )}
      {pickingCaptain && session && table ? (
        <CaptainPickerDialog
          title={table.sessions.length > 1 ? `${table.name} · ${name}` : table.name}
          groupId={session.groupId}
          current={session.captainName ?? ''}
          onDone={() => {
            setPickingCaptain(false);
            document.getElementById('cafe-panel-captain')?.focus();
          }}
        />
      ) : null}
      <ConfirmDialog
        open={freeing !== null}
        title={table ? `Free ${table.name}?` : 'Free table?'}
        message={
          freeing ? `End ${guestName(freeing)}'s session? Do this when the guests have left.` : ''
        }
        confirmLabel="Free table"
        onCancel={() => setFreeing(null)}
        onConfirm={() => {
          if (freeing) actions.onFree(freeing.groupId);
          setFreeing(null);
        }}
      />
    </ScreenPanel>
  );
}

/** The guest's phone orders: still with the cashier first, then in the kitchen and served. */
function phoneOrdersOf(
  session: BoardSession,
  { orders, cooking, delivered }: Pick<TableOrderActions, 'orders' | 'cooking' | 'delivered'>,
): TableOrder[] {
  const seen = new Set<string>();
  return [...orders, ...cooking, ...delivered].filter((o) => {
    if (o.groupId !== session.groupId || seen.has(o.id)) return false;
    seen.add(o.id);
    return true;
  });
}

interface GuestTabsProps {
  table: BoardTable;
  current: BoardSession | null;
  multiple: boolean;
  orders: TableOrder[];
  onPick: (session: BoardSession) => void;
  onNew: () => void;
}

/**
 * One tab per guest at the table, "Guest 1 · Sneha 📱 · Waiting for you", and "+ New guest" when
 * the shop takes several customers a table (H3). Buttons that say which one is open, as the
 * board's filters do.
 */
function GuestTabs({ table, current, multiple, orders, onPick, onNew }: GuestTabsProps) {
  const several = table.sessions.length > 1;
  return (
    <Box
      role="group"
      aria-label={`Guests at ${table.name}`}
      className={productChrome.cafeGuestTabs}
    >
      {several
        ? table.sessions.map((s, index) => {
            const word = guestTabWord(guestStatus(s, waitingOrders(orders, s.groupId)));
            const who = s.customerName?.trim() || 'Guest';
            const phone = isPhoneGuest(s, orders);
            const on = current?.groupId === s.groupId;
            return (
              <Button
                key={s.groupId}
                size="sm"
                variant={on ? 'solid' : 'outline'}
                aria-pressed={on}
                aria-label={`Guest ${index + 1}, ${who}${phone ? ', phone' : ''}, ${word}`}
                className={productChrome.cafeGuestTab}
                onClick={() => (on ? undefined : onPick(s))}
              >
                <Text as="span" className={productChrome.cafeGuestTabNo}>{`Guest ${
                  index + 1
                }`}</Text>
                <Text as="span" weight="semibold" className={productChrome.cafeGuestTabName}>
                  {who}
                </Text>
                {phone ? <Icon icon={Smartphone} size={14} strokeWidth={2} aria-hidden /> : null}
                <Text as="span" className={productChrome.cafeGuestTabWord}>
                  {word}
                </Text>
              </Button>
            );
          })
        : null}
      {multiple && table.active ? (
        <Button
          size="sm"
          variant={current === null ? 'solid' : 'ghost'}
          aria-pressed={current === null}
          className={productChrome.cafeGuestTab}
          onClick={() => (current === null ? undefined : onNew())}
        >
          {current === null ? 'New guest' : '+ New guest'}
        </Button>
      ) : null}
    </Box>
  );
}

interface GuestFoodProps {
  tableName: string;
  session: BoardSession;
}

/**
 * The guest's Food line in the order panel, as on the card, with Served while the food is in the
 * kitchen (cafe-dine-in-ux F-R4). Read from the board, which is read again every few seconds. A
 * guest without a shared bill has only phone orders, each with its own Served (H2).
 */
function GuestFood({ tableName, session }: GuestFoodProps) {
  const notify = useNotify;
  const serving = useServedMutation();
  const status = guestStatus(session);
  if (status.food === 'none') return null;
  const canServe =
    status.food === 'inKitchen' &&
    session.inKitchenCount !== undefined &&
    Boolean(session.purchaseId);
  return (
    <Inline gap="sm" align="center" justify="between" className={productChrome.cafePanelFood}>
      <Text as="span">
        <Text as="span" color="secondary">
          Food:
        </Text>{' '}
        <Text as="span" weight="semibold">
          {status.foodText}
        </Text>
      </Text>
      {canServe ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={serving.isPending}
          onClick={() =>
            serving.mutate(
              { groupId: session.groupId },
              {
                onSuccess: () => notify.success(`${tableName} served`),
                onError: (error) => notify.error(errorText(error)),
              },
            )
          }
        >
          Served
        </Button>
      ) : null}
    </Inline>
  );
}
