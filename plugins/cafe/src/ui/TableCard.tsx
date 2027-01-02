import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Smartphone } from 'lucide-react';
import { cartApi, tableCheckoutHref } from '@inventory-platform/product';
import { useNotify } from '@inventory-platform/session';
import {
  Box,
  Button,
  ConfirmDialog,
  Icon,
  Text,
  cn,
  productChrome,
  type ThemeAccent,
} from '@inventory-platform/ui-kit';
import { printKot } from '../lib/printKot';
import { reprintBill } from '../lib/printOrder';
import { payAmountText } from '../lib/paySheet';
import {
  STATE_WORDS,
  arrivedAt,
  guestName,
  guestStatus,
  isPhoneGuest,
  itemsLabel,
  openBillOf,
  openFor,
  tableState,
  waitingOrders,
  type TableState,
} from '../lib/tableBoardView';
import { captainLineText } from '../lib/captains';
import { usePunchMutation } from '../queries/hooks';
import { useServedMutation } from '../queries/tableOrders';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';
import { BillViewDialog, type BillViewAction } from './BillViewDialog';
import { CaptainPickerDialog } from './CaptainPicker';
import { GuestSheet } from './GuestSheet';
import { TableCustomerDialog } from './TableCustomerDialog';
import type { TableOrderActions } from './boardActions';

interface TableCardProps extends TableOrderActions {
  table: BoardTable;
  multiple: boolean;
  now: number;
  /** The id of the header button, which takes focus back when the panel closes. */
  id: string;
  /**
   * Opens the order panel on that guest; without one, on the guest who needs the cashier most
   * (cafe-dine-in-ux H1, H7).
   */
  onOpen: (session?: BoardSession) => void;
  /** Opens the pay sheet for a session's bill (cafe-dine-in-ux B1). */
  onPay: (session: BoardSession) => void;
  /** The shop takes payment before cooking: an unsent bill's main button pays (and sends). */
  payFirst?: boolean;
  /** The shop takes payment any time: Pay sits beside KOT while money is due. */
  payAny?: boolean;
}

/** The table's own colour, a thin stripe on the card's left edge (A6). */
export const STRIPE: Record<ThemeAccent, string> = {
  navy: productChrome.cafeTableStripeNavy,
  teal: productChrome.cafeTableStripeTeal,
  indigo: productChrome.cafeTableStripeIndigo,
  rose: productChrome.cafeTableStripeRose,
  amber: productChrome.cafeTableStripeAmber,
};

/** The state's colour on the card's header (A1). */
const STATE_CLASS: Record<TableState, string> = {
  attention: productChrome.cafeTableAttention,
  toPay: productChrome.cafeTableToPay,
  paid: productChrome.cafeTablePaid,
  free: '',
};

/** Food words that ask something of the cashier, shown in the "needs you" colour. */
const NEEDS_YOU_FOOD = new Set(['waiting', 'notFinished', 'notSent']);

/** Controls on a card that act by themselves; a tap anywhere else opens the guest (H7). */
const OWN_TAP = 'button, a, input, [role="menu"], [role="menuitem"]';

/**
 * A taken table: its name and state on the header, then one block per customer (A5). The grid
 * stretches every card of a row to one height; a single guest's main button sits at the bottom,
 * so the buttons of a row line up (Part A follow-up).
 */
export function TableCard({ table, id, onOpen, ...rest }: TableCardProps) {
  const state = tableState(table, (s) => waitingOrders(rest.orders, s.groupId));
  return (
    <Box
      role="group"
      aria-label={table.name}
      className={cn(
        productChrome.cafeTableCard,
        STATE_CLASS[state],
        table.color && productChrome.cafeTableStripe,
        table.color && STRIPE[table.color],
        table.sessions.length === 1 && productChrome.cafeTableCardSingle,
      )}
      // A pointer tap anywhere on the card but its controls opens the guest it is on (H7); the
      // header button is the one a keyboard and a screen reader reach.
      onClick={(event) => {
        const target = event.target as Element;
        if (target.closest(OWN_TAP)) return;
        // Dialogs the card opened sit inside it; their dimmed backdrop is no tap on the card.
        const zone = target === event.currentTarget ? target : target.closest('[data-tap]');
        if (!zone) return;
        const groupId = zone.getAttribute('data-tap');
        onOpen(table.sessions.find((s) => s.groupId === groupId));
      }}
    >
      {/* The colour says needs you / only payment left (F1); the guest lines say why in words. */}
      <Button
        id={id}
        variant="ghost"
        className={productChrome.cafeTableCardHead}
        aria-label={`${table.name}, ${STATE_WORDS[state]}`}
        onClick={() => onOpen()}
      >
        <Text as="span" weight="bold" className={productChrome.cafeTableCardName}>
          {table.name}
        </Text>
      </Button>
      {table.sessions.map((session, index) => (
        <CardSession
          key={session.groupId}
          table={table}
          session={session}
          // Two guests at one table are numbered, so one's "Paid" is not read as the other's (G5).
          guestNo={table.sessions.length > 1 ? index + 1 : undefined}
          onOpen={() => onOpen(session)}
          {...rest}
        />
      ))}
    </Box>
  );
}

type CardSessionProps = Omit<TableCardProps, 'id' | 'onOpen'> & {
  session: BoardSession;
  /** Opens the order panel on this guest. */
  onOpen: () => void;
  /** "Guest 1", "Guest 2" when the table holds several; none for a single guest. */
  guestNo?: number;
};

function CardSession({
  table,
  session,
  guestNo,
  multiple,
  now,
  orders,
  cooking,
  busy,
  onAction,
  onOpen,
  onPay,
  onFree,
  onMerge,
  onMoveTable,
  payFirst = false,
  payAny = false,
}: CardSessionProps) {
  const navigate = useNavigate();
  const notify = useNotify;
  const punch = usePunchMutation(session.purchaseId ?? '');
  const serving = useServedMutation();
  const [viewing, setViewing] = useState(false);
  const [naming, setNaming] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [pickingCaptain, setPickingCaptain] = useState(false);
  const [freeing, setFreeing] = useState(false);
  const [working, setWorking] = useState(false);

  const name = guestName(session);
  const { purchaseId } = session;
  const prepaid = session.amountDue === 0 && session.amountPaid > 0;
  const ofSession = (o: TableOrder) => o.groupId === session.groupId && o.status !== 'REJECTED';
  const waiting = waitingOrders(orders, session.groupId);
  const sentAlone = purchaseId ? [] : cooking.filter(ofSession);
  const status = guestStatus(session, waiting, payFirst);
  const phone = isPhoneGuest(session, [...orders, ...cooking]);
  const time = openFor(session.openedAt, now);
  const kind = status.main?.kind;
  const sends = kind === 'send' || kind === 'accept';
  const guestId = `cafe-table-guest-${session.groupId}`;
  const itemsId = `cafe-table-items-${session.groupId}`;
  const captainId = `cafe-table-captain-${session.groupId}`;
  const stopped = working || busy;
  const paidBill = session.billStatus === 'COMPLETED' || session.paidNotServed === true;
  // Focus goes back to the control a dialog was opened from: the guest's name, the item count or
  // the captain line.
  const closing =
    (close: () => void, opener = guestId) =>
    () => {
      close();
      document.getElementById(opener)?.focus();
    };

  const run = async (work: () => Promise<void>) => {
    setWorking(true);
    try {
      await work();
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    } finally {
      setWorking(false);
    }
  };

  const pay = () =>
    run(async () => {
      if (!purchaseId) {
        // A phone order has no bill until its ticket prints; its payment goes on the order itself.
        const [order, ...more] = waiting;
        if (order && !more.length && order.balance > 0) onAction('pay', order);
        else onOpen();
        return;
      }
      // An order not yet sent would be left off the bill; the panel says what to do with it.
      if (waiting.length) return onOpen();
      // Money due on a bill is settled on the board; the sheet reads the bill itself.
      if (session.amountDue > 0) return onPay(session);
      if (session.billStatus !== 'PENDING') {
        await cartApi.updateStatus({ purchaseId, status: 'PENDING', paymentMethod: 'CASH' });
      }
      navigate(
        tableCheckoutHref({ tableId: table.id, tableName: table.name, multiple }, purchaseId),
        { state: { purchaseId } },
      );
    });

  /** Sends to the kitchen and prints the ticket (A3). */
  const send = () =>
    run(async () => {
      // The queue has not loaded the order the board counts: the panel shows it when it does.
      if (!waiting.length && session.waitingCount + session.stalledCount > 0) return onOpen();
      if (waiting.length) {
        const ready = waiting.filter((o) => o.status === 'READY' || o.kotPending);
        // An unconfirmed payment is settled in the panel first.
        if (!ready.length) return onOpen();
        // Sending prints the ticket, and the order's own bill when it is paid in full.
        ready.forEach((o) => onAction('kot', o));
        return;
      }
      if (!purchaseId) return onOpen();
      const tickets = await punch.mutateAsync({ orderType: 'DINE_IN' });
      // The punch has already marked the items sent, so one failed slip must not drop the rest.
      let unprinted = false;
      for (const ticket of tickets) {
        try {
          await printKot(ticket.kotId);
        } catch {
          unprinted = true;
        }
      }
      if (unprinted) {
        notify.error(`${table.name}: Sent but not printed: open the bill and reprint the ticket.`);
      }
      if (prepaid) await reprintBill(purchaseId);
      else if (!tickets.length) notify.error(`${table.name}: nothing new to send to the kitchen.`);
      else notify.success(`${table.name} sent to kitchen`);
    });

  /** Served, or "Not served yet" (F4): every round and phone order of this guest at once. */
  const serve = (undo = false) =>
    run(async () => {
      await serving.mutateAsync({ groupId: session.groupId, undo });
      notify.success(undo ? `${table.name}: food is in the kitchen again` : `${table.name} served`);
    });

  /** The bill on paper: the shared bill, else the bills of paid orders already in the kitchen. */
  const printBill = () =>
    run(async () => {
      if (purchaseId) return reprintBill(purchaseId);
      const billed = sentAlone.filter((o) => o.billed && o.purchaseId);
      if (!billed.length) notify.error(`${table.name}: no bill to print yet.`);
      billed.forEach((o) => onAction('reprintBill', o));
    });

  // What the guest's ⋯ menu held, in the Guest sheet now (cafe-dine-in-ux I4). Each one closes
  // the sheet first, as the page's dialog or the pay sheet takes over; Print bill leaves it open.
  const fromSheet = (act: () => void) => () => {
    setSheet(false);
    act();
  };
  const sheetActions: BillViewAction[] = [
    { id: 'bill', label: 'Print bill', onSelect: () => void printBill(), disabled: stopped },
    // Money due while the main button sends to the kitchen: paying stays one tap away.
    ...(sends && session.amountDue > 0
      ? [
          {
            id: 'pay',
            label: `Pay ${payAmountText(session.amountDue)}`,
            onSelect: fromSheet(() => void pay()),
            disabled: stopped,
          },
        ]
      : []),
    // An older API does not say what is unsent, so the card cannot offer it as the main button.
    ...(!sends && purchaseId && session.unsentCount === undefined
      ? [
          {
            id: 'send',
            label: 'KOT',
            onSelect: fromSheet(() => void send()),
            disabled: stopped,
          },
        ]
      : []),
    ...(status.undoServed
      ? [
          {
            id: 'unserved',
            label: 'Not served yet',
            onSelect: fromSheet(() => void serve(true)),
            disabled: stopped,
          },
        ]
      : []),
    // Food still in the kitchen: freeing the table is not the next step, so it waits here (F5).
    ...(status.freeInMenu
      ? [
          {
            id: 'free',
            label: 'Free table',
            onSelect: fromSheet(() => setFreeing(true)),
            disabled: stopped,
          },
        ]
      : []),
    // As the order panel's More menu (H3): a paid guest stays where they are.
    ...(!paidBill && table.active
      ? [
          {
            id: 'move-table',
            label: table.shopQr ? 'Assign table' : 'Move to another table',
            onSelect: fromSheet(() => onMoveTable(session, table)),
            disabled: stopped,
          },
        ]
      : []),
    ...(table.sessions.length > 1 && !paidBill
      ? [
          {
            id: 'merge',
            label: 'Merge into another guest',
            onSelect: fromSheet(() => onMerge(session, table)),
            disabled: stopped,
          },
        ]
      : []),
  ];

  /** The guest's one main button (A3, F4); the items dialog offers the same one. */
  const onMain: Record<NonNullable<typeof kind>, () => void> = {
    accept: () => void send(),
    send: () => void send(),
    checkPayment: onOpen,
    pay: () => void pay(),
    return: () => void pay(),
    // A bill the guest paid in full from the table is closed on the payment page.
    closeBill: () => void pay(),
    served: () => void serve(),
    free: () => setFreeing(true),
  };
  const main: BillViewAction | null =
    status.main && kind
      ? {
          id: 'main',
          label: status.main.label,
          onSelect: onMain[kind],
          disabled: kind === 'checkPayment' ? false : stopped,
          variant:
            kind === 'return' || kind === 'free' || kind === 'closeBill' ? 'outline' : undefined,
        }
      : null;
  // The items dialog closes before one of its buttons acts: the pay sheet, Sell or the table's
  // panel takes over. Print bill leaves it open.
  const leaving = (act: () => void) => () => {
    closing(() => setViewing(false), itemsId)();
    act();
  };
  const dialogActions: BillViewAction[] = [
    {
      id: 'add',
      // Everything opens in the order panel now (H1); a bill whose payment was started, its page.
      label:
        session.billStatus === 'PENDING' && openBillOf(session) ? 'Payment page' : 'Open order',
      onSelect: leaving(onOpen),
      variant: 'outline',
    },
    {
      id: 'bill',
      label: 'Print bill',
      onSelect: () => void printBill(),
      disabled: stopped,
      variant: 'outline',
    },
    ...(main ? [{ ...main, onSelect: leaving(main.onSelect) }] : []),
  ];

  return (
    <Box
      role="group"
      aria-label={guestNo ? `Guest ${guestNo}, ${name}` : name}
      className={productChrome.cafeTableGuest}
    >
      <Box className={productChrome.cafeTableGuestTop} data-tap={session.groupId}>
        {/* The card's tap opens this guest (H7); the header button is the one a keyboard reaches. */}
        <Box className={productChrome.cafeTableGuestInfo}>
          {/* "Guest 2" over "Vikram" at a table of several, so one's Paid is not read as the other's (G5). */}
          {guestNo ? (
            <Text as="span" variant="caption" className={productChrome.cafeTableGuestNo}>
              {`Guest ${guestNo}`}
            </Text>
          ) : null}
          {/* The guest's name opens the Guest sheet (I4): name, captain, when they came, and the
              actions that are not the main button. */}
          <Button
            id={guestId}
            variant="ghost"
            className={cn(productChrome.cafeTableGuestNameRow, productChrome.cafeTableGuestButton)}
            aria-haspopup="dialog"
            aria-label={`Guest: ${name}${phone ? ', phone order' : ''}, ${table.name}`}
            title={session.customerName?.trim() || undefined}
            onClick={() => setSheet(true)}
          >
            <Text as="span" weight="semibold" className={productChrome.cafeTableGuestName}>
              {/* A guest without a name: the card says how long ago they came, the sheet when. */}
              {session.customerName?.trim() || 'Guest'}
            </Text>
            {/* Ordered from their own phone by the table's QR (F2). */}
            {phone ? (
              <Box as="span" className={productChrome.cafeTablePhone}>
                <Icon icon={Smartphone} size={16} strokeWidth={2} aria-hidden />
                Phone
              </Box>
            ) : null}
          </Button>
          <Box className={productChrome.cafeTableGuestMeta}>
            {time ? (
              // The time is part of the guest's line: a tap opens the sheet too. The name's button
              // is the one a keyboard and a screen reader reach.
              <Text
                as="span"
                variant="caption"
                color="secondary"
                className={productChrome.cafeTableGuestTime}
                data-guest-line
                onClick={(event) => {
                  event.stopPropagation();
                  setSheet(true);
                }}
              >
                {`${time} ·`}
              </Text>
            ) : null}
            {/* The item count opens the items dialog; it sits inside the tap target, so it keeps its own tap. */}
            <Button
              id={itemsId}
              variant="ghost"
              size="sm"
              className={productChrome.cafeTableItems}
              aria-label={`View items, ${table.name}, ${name}`}
              aria-haspopup="dialog"
              onClick={(event) => {
                event.stopPropagation();
                setViewing(true);
              }}
            >
              {`${itemsLabel(session)} ›`}
            </Button>
          </Box>
          {/* Two plain lines: where the food is and where the money is (F1). */}
          <Box className={productChrome.cafeTableLines}>
            <Box as="span" className={productChrome.cafeTableLine}>
              <Box as="span" className={productChrome.cafeTableLineLabel}>
                Food:
              </Box>{' '}
              <Box
                as="span"
                className={cn(
                  productChrome.cafeTableLineValue,
                  NEEDS_YOU_FOOD.has(status.food) && productChrome.cafeTableLineNeeds,
                )}
              >
                {status.foodText}
              </Box>
            </Box>
            <Box as="span" className={productChrome.cafeTableLine}>
              <Box as="span" className={productChrome.cafeTableLineLabel}>
                Bill:
              </Box>{' '}
              <Box
                as="span"
                className={cn(
                  productChrome.cafeTableLineValue,
                  status.bill === 'claim' && productChrome.cafeTableLineNeeds,
                  status.bill === 'paid' && productChrome.cafeTableLinePaid,
                )}
              >
                {status.billText}
              </Box>
            </Box>
            {/* Who serves the table (I5): small and muted, opens the picker directly. */}
            <Button
              id={captainId}
              variant="ghost"
              size="sm"
              className={cn(
                productChrome.cafeTableCaptain,
                !session.captainName?.trim() && productChrome.cafeTableCaptainNone,
              )}
              aria-haspopup="dialog"
              aria-label={`${captainLineText(session.captainName)}, ${table.name}, ${name}`}
              onClick={() => setPickingCaptain(true)}
            >
              {captainLineText(session.captainName)}
            </Button>
          </Box>
        </Box>
      </Box>

      {main ? (
        <Box
          className={cn(
            productChrome.cafeTableGuestActions,
            // "Accept & KOT" is too long to share a row with Pay: one above the other.
            payAny &&
              kind === 'accept' &&
              session.amountDue > 0 &&
              !status.served &&
              productChrome.cafeTableGuestActionsStacked,
          )}
          data-tap={session.groupId}
        >
          <Button
            variant={main.variant}
            className={productChrome.cafeTableCardMain}
            disabled={main.disabled}
            onClick={main.onSelect}
          >
            {main.label}
          </Button>
          {/* Any time: the money can come before the kitchen, so Pay sits beside KOT. */}
          {payAny && sends && session.amountDue > 0 && !status.served ? (
            <Button
              variant="outline"
              className={cn(productChrome.cafeTableServed, productChrome.cafeTablePayBeside)}
              aria-label={`Pay ${payAmountText(session.amountDue)}, ${table.name}, ${name}`}
              disabled={stopped}
              onClick={() => void pay()}
            >
              {`Pay ${payAmountText(session.amountDue)}`}
            </Button>
          ) : null}
          {/* Food in the kitchen while money is due: Served beside Pay, on every card (F4, G4). */}
          {status.served ? (
            <Button
              variant="outline"
              className={productChrome.cafeTableServed}
              aria-label={`Served, ${table.name}, ${name}`}
              disabled={stopped}
              onClick={() => void serve()}
            >
              Served
            </Button>
          ) : null}
        </Box>
      ) : null}

      {viewing ? (
        <BillViewDialog
          title={`${table.name} · ${name}`}
          note={`Came ${arrivedAt(session.openedAt, now)}`}
          status={{ food: status.foodText, bill: status.billText }}
          purchaseId={purchaseId}
          waiting={waiting}
          sent={sentAlone}
          actions={dialogActions}
          onClose={closing(() => setViewing(false), itemsId)}
        />
      ) : null}
      {sheet ? (
        <GuestSheet
          title={`${table.name} · ${name}`}
          captainTitle={table.sessions.length > 1 ? `${table.name} · ${name}` : table.name}
          groupId={session.groupId}
          customerName={session.customerName ?? ''}
          purchaseId={purchaseId}
          phone={waiting.find((o) => o.customerPhone)?.customerPhone ?? null}
          captainName={session.captainName ?? ''}
          came={`${arrivedAt(session.openedAt, now)}${time ? ` · ${time}` : ''}`}
          // Only an open bill can take another customer.
          onEditCustomer={
            purchaseId && session.billStatus === 'CREATED'
              ? () => {
                  setSheet(false);
                  setNaming(true);
                }
              : undefined
          }
          actions={sheetActions}
          onClose={closing(() => setSheet(false))}
        />
      ) : null}
      {pickingCaptain ? (
        <CaptainPickerDialog
          title={table.sessions.length > 1 ? `${table.name} · ${name}` : table.name}
          groupId={session.groupId}
          current={session.captainName ?? ''}
          onDone={closing(() => setPickingCaptain(false), captainId)}
        />
      ) : null}
      {naming && purchaseId ? (
        <TableCustomerDialog
          title={`Customer at ${table.name}`}
          purchaseId={purchaseId}
          name={session.customerName ?? ''}
          onClose={closing(() => setNaming(false))}
        />
      ) : null}
      <ConfirmDialog
        open={freeing}
        title={`Free ${table.name}?`}
        message={`End ${name}'s session? Do this when the guests have left.`}
        confirmLabel="Free table"
        onCancel={closing(() => setFreeing(false))}
        onConfirm={() => {
          onFree(session.groupId);
          setFreeing(false);
        }}
      />
    </Box>
  );
}
