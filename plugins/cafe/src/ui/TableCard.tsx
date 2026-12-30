import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Banknote, ConciergeBell, Eye, Printer, Timer, UserRound } from 'lucide-react';
import { cartApi, tableCheckoutHref } from '@inventory-platform/product';
import { useNotify } from '@inventory-platform/session';
import {
  Badge,
  Box,
  Button,
  Icon,
  Inline,
  Text,
  cn,
  productChrome,
  type ThemeAccent,
} from '@inventory-platform/ui-kit';
import { printKot } from '../lib/printKot';
import { reprintBill } from '../lib/printOrder';
import {
  arrivedAt,
  attentionText,
  guestName,
  moneyText,
  oncePerBill,
  openFor,
} from '../lib/tableBoardView';
import { usePunchMutation } from '../queries/hooks';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';
import { BillViewDialog } from './BillViewDialog';
import { TableCaptainDialog } from './TableCaptainDialog';
import { TableCustomerDialog } from './TableCustomerDialog';
import type { TableOrderActions } from './TablePanel';

interface TableCardProps extends TableOrderActions {
  table: BoardTable;
  multiple: boolean;
  now: number;
  open: boolean;
  opensPanel: boolean;
  /** The id of the header button, which takes focus back when the panel closes. */
  id: string;
  /** The header's tap: the table's bill, or its panel. */
  onTap: () => void;
  onOpenPanel: () => void;
}

const HEAD_COLOR: Record<ThemeAccent, string> = {
  navy: productChrome.cafeTableHeadNavy,
  teal: productChrome.cafeTableHeadTeal,
  indigo: productChrome.cafeTableHeadIndigo,
  rose: productChrome.cafeTableHeadRose,
  amber: productChrome.cafeTableHeadAmber,
};

/** A taken table: its name in the theme colour, then one block per customer. */
export function TableCard({ table, open, opensPanel, id, onTap, ...rest }: TableCardProps) {
  return (
    <Box
      role="group"
      aria-label={table.name}
      className={cn(productChrome.cafeTableCard, open && productChrome.cafeTableCardOpen)}
    >
      <Button
        id={id}
        className={cn(productChrome.cafeTableCardHead, table.color && HEAD_COLOR[table.color])}
        aria-expanded={open || opensPanel ? open : undefined}
        onClick={onTap}
      >
        {table.name}
      </Button>
      {table.sessions.map((session) => (
        <CardSession key={session.groupId} table={table} session={session} {...rest} />
      ))}
    </Box>
  );
}

type CardSessionProps = Omit<TableCardProps, 'open' | 'opensPanel' | 'id' | 'onTap'> & {
  session: BoardSession;
};

function CardSession({
  table,
  session,
  multiple,
  now,
  orders,
  cooking,
  busy,
  onAction,
  onOpenPanel,
}: CardSessionProps) {
  const navigate = useNavigate();
  const notify = useNotify;
  const punch = usePunchMutation(session.purchaseId ?? '');
  const [viewing, setViewing] = useState(false);
  const [naming, setNaming] = useState(false);
  const [pickingCaptain, setPickingCaptain] = useState(false);
  const [showArrival, setShowArrival] = useState(false);
  const [working, setWorking] = useState(false);

  const name = guestName(session);
  const attention = attentionText(session);
  const money = moneyText(session);
  const paid = money === 'Paid';
  const { purchaseId } = session;
  const prepaid = session.amountDue === 0 && session.amountPaid > 0;
  const ofSession = (o: TableOrder) => o.groupId === session.groupId && o.status !== 'REJECTED';
  const waiting = orders.filter((o) => ofSession(o) && (o.status !== 'SENT' || o.kotPending));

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
        else onOpenPanel();
        return;
      }
      // An order not yet sent would be left off the bill; the panel says what to do with it.
      if (waiting.length) return onOpenPanel();
      if (session.billStatus !== 'PENDING') {
        await cartApi.updateStatus({ purchaseId, status: 'PENDING', paymentMethod: 'CASH' });
      }
      navigate(
        tableCheckoutHref({ tableId: table.id, tableName: table.name, multiple }, purchaseId),
        { state: { purchaseId } },
      );
    });

  const print = () =>
    run(async () => {
      if (waiting.length) {
        const ready = waiting.filter((o) => o.status === 'READY' || o.kotPending);
        // An unconfirmed payment is settled in the panel first.
        if (!ready.length) return onOpenPanel();
        // Sending prints the ticket, and the order's own bill when it is paid in full.
        ready.forEach((o) => onAction('kot', o));
        return;
      }
      if (!purchaseId) {
        // Paid and already in the kitchen: an order with a bill of its own prints again whole, and
        // the table's paid bill prints once, however many orders are on it.
        const sent = cooking.filter(ofSession);
        if (!sent.length) notify.error(`${table.name}: Nothing left to print.`);
        sent.filter((o) => !o.tableBillPaid).forEach((o) => onAction('print', o));
        oncePerBill(sent.filter((o) => o.tableBillPaid)).forEach((o) => onAction('reprintBill', o));
        return;
      }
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
    });

  return (
    <Box className={productChrome.cafeTableCardBody}>
      {attention ? (
        <Box>
          <Badge variant="warning">{attention}</Badge>
        </Box>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        className={productChrome.cafeTableCardRow}
        aria-label={
          session.captainName ? `Captain: ${session.captainName}` : `Select captain, ${name}`
        }
        onClick={() => setPickingCaptain(true)}
      >
        <Icon icon={ConciergeBell} size="sm" aria-hidden />
        <Text as="span" variant="label" className={productChrome.cafeTableCardPick}>
          {session.captainName || 'Select Captain'}
        </Text>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={productChrome.cafeTableCardRow}
        aria-label={`Customer: ${name}`}
        // Only an open bill can take another customer; otherwise show the order and its actions.
        onClick={() => (session.billStatus === 'CREATED' ? setNaming(true) : onOpenPanel())}
      >
        <Icon icon={UserRound} size="sm" aria-hidden />
        <Text as="span" variant="label">
          {name}
        </Text>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={productChrome.cafeTableCardRow}
        title="When they came"
        aria-expanded={showArrival}
        onClick={() => setShowArrival((shown) => !shown)}
      >
        <Icon icon={Timer} size="sm" aria-hidden />
        <Text as="span" variant="caption">
          {openFor(session.openedAt, now)}
          {/* Unbroken, so a narrow card wraps before "came" and not inside the time. */}
          {showArrival
            ? ` · ${`came ${arrivedAt(session.openedAt, now)}`.replace(/\s/g, '\u00a0')}`
            : ''}
        </Text>
      </Button>
      {money ? (
        <Button
          variant="ghost"
          size="sm"
          className={cn(productChrome.cafeTableCardRow, paid && productChrome.cafeTableCardPaid)}
          aria-label={session.amountDue > 0 ? `Take payment ${money}` : `${money}, ${name}`}
          disabled={working || busy}
          onClick={() => void pay()}
        >
          <Icon icon={Banknote} size="sm" aria-hidden />
          <Text as="span" weight="bold" color={paid ? 'success' : 'primary'}>
            {money}
          </Text>
        </Button>
      ) : null}
      <Inline gap="xs" justify="between" flexWrap>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Icon icon={Eye} size="sm" aria-hidden />}
          aria-label={`View ${table.name}, ${name}`}
          onClick={() => setViewing(true)}
        >
          View
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Icon icon={Printer} size="sm" aria-hidden />}
          aria-label={`Print ${table.name}, ${name}`}
          disabled={working || busy}
          onClick={() => void print()}
        >
          Print
        </Button>
      </Inline>

      {viewing ? (
        <BillViewDialog
          title={`${table.name} · ${name}`}
          purchaseId={purchaseId}
          waiting={waiting}
          sent={purchaseId ? [] : cooking.filter(ofSession)}
          onClose={() => setViewing(false)}
        />
      ) : null}
      {pickingCaptain ? (
        <TableCaptainDialog
          tableName={table.name}
          groupId={session.groupId}
          name={session.captainName ?? ''}
          onClose={() => setPickingCaptain(false)}
        />
      ) : null}
      {naming && purchaseId ? (
        <TableCustomerDialog
          title={`Customer at ${table.name}`}
          purchaseId={purchaseId}
          name={session.customerName ?? ''}
          onClose={() => setNaming(false)}
        />
      ) : null}
    </Box>
  );
}
