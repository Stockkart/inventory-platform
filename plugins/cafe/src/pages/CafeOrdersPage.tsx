import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Button,
  ConfirmDialog,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import {
  useTableGroupsQuery,
  useTableOrderAction,
  useTableOrderKitchenQuery,
  useTableOrderKotMutation,
  useTableOrderQueueQuery,
} from '../queries/tableOrders';
import { preloadSellCatalog } from '@inventory-platform/product';
import { NotPrintedError } from '@inventory-platform/product/print';
import { printOrder, reprintBill, type PrintOrderOptions } from '../lib/printOrder';
import { lineLabel, rupees, waitingIds } from '../lib/tableOrderView';
import { guestName } from '../lib/tableBoardView';
import { useTableBoardQuery } from '../queries/tables';
import { useBoardKey } from '../ui/BoardKey';
import { useNewOrderSound } from '../lib/useNewOrderSound';
import { PaymentDialog } from '../ui/PaymentDialog';
import { BoardMenu } from '../ui/BoardMenu';
import { AddTableDialog, TableBoard } from '../ui/TableBoard';
import type { TableOrderAction } from '../ui/boardActions';
import type { PaymentMode, TableGroup, TableOrder, TableOrderPayInput } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';

export function meta() {
  return [
    { title: 'Dine In - StockKart' },
    {
      name: 'description',
      content: 'Your tables, their bills and the orders guests place by QR code',
    },
  ];
}

const MODES: { value: PaymentMode; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK', label: 'Bank transfer' },
];

/** Check payment → Not received: the reason the Reject dialog starts with (cafe-dine-in-ux H2). */
const NOT_RECEIVED = 'Payment not received';

type Dialog = {
  action: 'pay' | 'refund' | 'edit' | 'reject' | 'move';
  order: TableOrder;
  /** Reject: the reason it starts with. */
  reason?: string;
} | null;

/** A guest the cashier acts on as a whole: merge, move to another table, close the session. */
interface GuestAt {
  groupId: string;
  tableId: string;
  tableName: string;
  name: string;
}

const guestAt = (session: BoardSession, table: BoardTable): GuestAt => ({
  groupId: session.groupId,
  tableId: table.id,
  tableName: table.name,
  name: guestName(session),
});

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

/** Tables & QR: where tables are named, coloured and their QR codes printed. */
const TABLES_PATH = '/dashboard/cafe-tables';

export function CafeOrdersPage() {
  const navigate = useNavigate();
  const [addingTable, setAddingTable] = useState(false);
  const notify = useNotify;
  const queue = useTableOrderQueueQuery();
  const orders = useMemo(() => queue.data ?? [], [queue.data]);
  const { soundOn, setSoundOn } = useNewOrderSound(queue.data ? waitingIds(orders) : undefined);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [merging, setMerging] = useState<GuestAt | null>(null);
  const [moving, setMoving] = useState<GuestAt | null>(null);
  const [closing, setClosing] = useState<GuestAt | null>(null);
  // Orders whose ticket was punched but did not print; "Print ticket again" prints them.
  const [unprinted, setUnprinted] = useState<Record<string, PrintOrderOptions>>({});
  const boardKey = useBoardKey();
  // The menu is read while the cashier looks at the board, so the first table opens with its
  // dishes on screen (cafe-dine-in-ux E7).
  useEffect(() => {
    void preloadSellCatalog();
  }, []);
  const kitchen = useTableOrderKitchenQuery();
  const cooking = kitchen.data?.cooking ?? [];
  const delivered = kitchen.data?.delivered ?? [];
  // Read by the board too; the same query, so no second request.
  const board = useTableBoardQuery();
  const groups = useTableGroupsQuery(dialog?.action === 'move' || merging !== null);
  const otherSessions = (at: { tableId: string; groupId: string }) =>
    (groups.data ?? []).filter((g) => g.tableId === at.tableId && g.id !== at.groupId);

  const kot = useTableOrderKotMutation();
  const pay = useTableOrderAction((v: { id: string; input: TableOrderPayInput }) =>
    cafeTableOrdersApi.addPayment(v.id, v.input),
  );
  const refund = useTableOrderAction((v: { id: string; mode: PaymentMode; amount: number }) =>
    cafeTableOrdersApi.addRefund(v.id, { mode: v.mode, amount: v.amount }),
  );
  const reject = useTableOrderAction((v: { id: string; reason: string }) =>
    cafeTableOrdersApi.reject(v.id, v.reason || undefined),
  );
  const edit = useTableOrderAction(
    (v: { id: string; quantities: Record<string, number>; order: TableOrder }) =>
      cafeTableOrdersApi.edit(
        v.id,
        v.order.lines
          .map((line) => ({
            sellableRef: line.sellableRef,
            quantity: v.quantities[line.sellableRef] ?? line.quantity,
            note: line.note,
          }))
          .filter((line) => line.quantity > 0),
      ),
  );
  const move = useTableOrderAction((v: { id: string; groupId: string }) =>
    cafeTableOrdersApi.move(v.id, v.groupId),
  );
  const moveTable = useTableOrderAction((v: { groupId: string; tableId: string }) =>
    cafeTableOrdersApi.moveToTable(v.groupId, v.tableId),
  );
  const merge = useTableOrderAction((v: { groupId: string; intoGroupId: string }) =>
    cafeTableOrdersApi.mergeGroup(v.groupId, v.intoGroupId),
  );
  const close = useTableOrderAction((groupId: string) => cafeTableOrdersApi.closeGroup(groupId));
  const markDelivered = useTableOrderAction((id: string) => cafeTableOrdersApi.delivered(id));
  const undoDelivered = useTableOrderAction((id: string) => cafeTableOrdersApi.undoDelivered(id));

  const busy =
    kot.isPending ||
    pay.isPending ||
    refund.isPending ||
    reject.isPending ||
    edit.isPending ||
    move.isPending ||
    moveTable.isPending ||
    merge.isPending ||
    close.isPending ||
    markDelivered.isPending ||
    undoDelivered.isPending;

  /** Runs an action and says how it went; true when it went through. */
  const attempt = (work: Promise<unknown>, done: string) =>
    work.then(
      () => {
        notify.success(done);
        setDialog(null);
        setMerging(null);
        setMoving(null);
        return true;
      },
      (error: unknown) => {
        notify.error(errorText(error));
        return false;
      },
    );

  const print = async (order: TableOrder, done: string, options: PrintOrderOptions) => {
    try {
      await printOrder(order.id, order.orderNo, options);
      setUnprinted(({ [order.id]: _done, ...rest }) => rest);
      notify.success(done);
    } catch (error) {
      // A printer that got nothing has no first copy to stamp a second one against.
      const again =
        error instanceof NotPrintedError && !options.reprint
          ? { ...options, reprint: false }
          : options;
      setUnprinted((u) => ({ ...u, [order.id]: again }));
      notify.error(
        `Order #${order.orderNo} is with the kitchen, but it did not print. ${errorText(error)}`,
      );
    }
  };

  const sendToKitchen = async (order: TableOrder) => {
    try {
      const result = await kot.mutateAsync(order.id);
      // One message for every send (F8): "T5 sent to kitchen".
      const done = `${order.tableName} sent to kitchen`;
      // Items can be set to print no ticket; then only a bill of its own is left to print.
      const ownBill = order.paid > 0 && order.balance <= 0 && !result.billError;
      if (result.tickets.length || ownBill) {
        // A retry of a failed bill: the ticket went out the first time, unless the printer got nothing.
        const retried = order.kotPending && order.purchaseId ? true : undefined;
        const reprint = unprinted[order.id]?.reprint ?? retried;
        await print(order, done, reprint === undefined ? { bill: true } : { bill: true, reprint });
      } else {
        notify.success(done);
      }
      if (result.billError) {
        notify.error(`Order #${order.orderNo}: bill not made. ${result.billError}`);
      }
    } catch (error) {
      notify.error(errorText(error));
    }
  };

  const onAction = (action: TableOrderAction, order: TableOrder) => {
    if (action === 'kot') {
      void sendToKitchen(order);
    } else if (action === 'print') {
      void print(order, `Order #${order.orderNo} printed`, unprinted[order.id] ?? {});
    } else if (action === 'reprintKot') {
      void print(order, `Order #${order.orderNo} printed`, { bill: false, reprint: true });
    } else if (action === 'reprintBill') {
      if (order.purchaseId) {
        void reprintBill(order.purchaseId).catch((error: unknown) =>
          notify.error(errorText(error)),
        );
      }
    } else if (action === 'delivered') {
      void attempt(markDelivered.mutateAsync(order.id), `${order.tableName} served`);
    } else if (action === 'undo') {
      void attempt(
        undoDelivered.mutateAsync(order.id),
        `${order.tableName}: food is in the kitchen again`,
      );
    } else if (action === 'notReceived') {
      setDialog({ action: 'reject', order, reason: NOT_RECEIVED });
    } else {
      setDialog({ action, order });
    }
  };

  return (
    <Stack gap="lg">
      <PageHeader
        actions={
          // Settings of the board, out of the way of selling (cafe-dine-in-ux A8, H6).
          <BoardMenu
            label="Board options"
            text="Board options"
            items={[
              { id: 'add', label: 'Add table', onSelect: () => setAddingTable(true) },
              { id: 'tables', label: 'Tables & QR', onSelect: () => navigate(TABLES_PATH) },
              // A hidden key has no other way back (F7).
              {
                id: 'key',
                label: `Colour key: ${boardKey.shown ? 'On' : 'Off'}`,
                onSelect: () => boardKey.setShown(!boardKey.shown),
              },
            ]}
          />
        }
      />
      {addingTable ? <AddTableDialog onClose={() => setAddingTable(false)} /> : null}

      <TableBoard
        orders={orders}
        cooking={cooking}
        delivered={delivered}
        ordersError={queue.error ?? kitchen.error}
        busy={busy}
        printPending={(orderId) => orderId in unprinted}
        onAction={onAction}
        onConfirmPayment={(order, input) =>
          attempt(pay.mutateAsync({ id: order.id, input }), 'Payment confirmed')
        }
        onMerge={(session, table) => setMerging(guestAt(session, table))}
        onMoveTable={(session, table) => setMoving(guestAt(session, table))}
        onFree={(groupId) => void attempt(close.mutateAsync(groupId), 'Table freed')}
        onCloseSession={(session, table) => setClosing(guestAt(session, table))}
        keyShown={boardKey.shown}
        onHideKey={() => boardKey.setShown(false)}
        soundOn={soundOn}
        onSoundChange={setSoundOn}
      />

      <ConfirmDialog
        open={closing !== null}
        title="Close session?"
        message={closing ? `Close ${closing.name}'s session? Waiting orders are rejected.` : ''}
        confirmLabel="Close session"
        loading={close.isPending}
        onCancel={() => setClosing(null)}
        onConfirm={() => {
          if (closing) void attempt(close.mutateAsync(closing.groupId), 'Session closed');
          setClosing(null);
        }}
      />
      {dialog?.action === 'pay' ? (
        <PaymentDialog
          key={`pay${dialog.order.id}`}
          order={dialog.order}
          pending={busy}
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            attempt(pay.mutateAsync({ id: dialog.order.id, input }), 'Payment saved')
          }
        />
      ) : null}
      {dialog?.action === 'refund' ? (
        <MoneyDialog
          key={`refund${dialog.order.id}`}
          title="Hand back money"
          order={dialog.order}
          pending={busy}
          onClose={() => setDialog(null)}
          onSubmit={(mode, amount) =>
            attempt(refund.mutateAsync({ id: dialog.order.id, mode, amount }), 'Refund saved')
          }
        />
      ) : null}
      {dialog?.action === 'reject' ? (
        <ReasonDialog
          order={dialog.order}
          initialReason={dialog.reason}
          pending={busy}
          onClose={() => setDialog(null)}
          onSubmit={(reason) =>
            attempt(reject.mutateAsync({ id: dialog.order.id, reason }), 'Order rejected')
          }
        />
      ) : null}
      {dialog?.action === 'edit' ? (
        <EditDialog
          order={dialog.order}
          pending={busy}
          onClose={() => setDialog(null)}
          onSubmit={(quantities) =>
            attempt(
              edit.mutateAsync({ id: dialog.order.id, quantities, order: dialog.order }),
              'Order updated',
            )
          }
        />
      ) : null}
      {dialog?.action === 'move' ? (
        <GroupDialog
          title={`Move order #${dialog.order.orderNo}`}
          confirmLabel="Move"
          tableName={dialog.order.tableName}
          groups={otherSessions(dialog.order)}
          pending={busy || groups.isPending}
          loadError={groups.data ? null : groups.error}
          onClose={() => setDialog(null)}
          onSubmit={(groupId) =>
            attempt(move.mutateAsync({ id: dialog.order.id, groupId }), 'Order moved')
          }
        />
      ) : null}
      {merging ? (
        <GroupDialog
          title={`Merge ${merging.name} into another guest`}
          confirmLabel="Merge"
          tableName={merging.tableName}
          groups={otherSessions(merging)}
          pending={busy || groups.isPending}
          loadError={groups.data ? null : groups.error}
          onClose={() => setMerging(null)}
          onSubmit={(groupId) =>
            attempt(
              merge.mutateAsync({ groupId: merging.groupId, intoGroupId: groupId }),
              'Guests merged',
            )
          }
        />
      ) : null}
      {moving ? (
        <MoveTableDialog
          guest={moving}
          tables={board.data?.tables ?? []}
          multiple={board.data?.multipleCustomers ?? true}
          pending={busy}
          onClose={() => setMoving(null)}
          onSubmit={(table) =>
            attempt(
              moveTable.mutateAsync({ groupId: moving.groupId, tableId: table.id }),
              board.data?.tables.some((t) => t.id === moving.tableId && t.shopQr)
                ? `${moving.tableName} is at ${table.name}`
                : `${moving.name} moved to ${table.name}`,
            )
          }
        />
      ) : null}
    </Stack>
  );
}

interface MoveTableDialogProps {
  guest: GuestAt;
  tables: BoardTable[];
  multiple: boolean;
  pending: boolean;
  onClose: () => void;
  onSubmit: (table: BoardTable) => void;
}

/**
 * Move to another table (cafe-dine-in-ux H3): free tables first. A shop with one customer per
 * table lists only free ones; with several, a taken table is listed with its guests' count.
 */
function MoveTableDialog({
  guest,
  tables,
  multiple,
  pending,
  onClose,
  onSubmit,
}: MoveTableDialogProps) {
  const [tableId, setTableId] = useState('');
  // From the Shop QR this is giving the guest a table (cafe Shop QR); nobody moves onto it.
  const fromShopQr = tables.some((t) => t.id === guest.tableId && t.shopQr);
  const choices = tables
    .filter(
      (t) => t.id !== guest.tableId && !t.shopQr && t.active && (multiple || !t.sessions.length),
    )
    .sort((a, b) => Number(a.sessions.length > 0) - Number(b.sessions.length > 0));
  const options = choices.map((t) => ({
    value: t.id,
    label: t.sessions.length
      ? `${t.name} · ${t.sessions.length} ${t.sessions.length === 1 ? 'guest' : 'guests'}`
      : `${t.name} · Free`,
  }));
  const picked = choices.find((t) => t.id === tableId);
  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header
        title={fromShopQr ? `Give ${guest.name} a table` : `Move ${guest.name} to another table`}
        onClose={onClose}
      />
      <Modal.Body>
        <Stack gap="md">
          {options.length ? (
            <FormField label={fromShopQr ? 'Table' : 'To table'} htmlFor="move-guest-table">
              <Select
                id="move-guest-table"
                value={tableId}
                options={[{ value: '', label: 'Pick a table' }, ...options]}
                onChange={(e) => setTableId(e.target.value)}
              />
            </FormField>
          ) : (
            <Text>No other table is free.</Text>
          )}
          <Text variant="caption" color="secondary">
            {fromShopQr
              ? `The bill and phone orders go to that table. ${guest.name} keeps ${guest.tableName} on the bill.`
              : `The bill and phone orders go with ${guest.name}. Kitchen tickets already printed keep ${guest.tableName}.`}
          </Text>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={pending} disabled={!picked} onClick={() => picked && onSubmit(picked)}>
          {fromShopQr ? 'Assign' : 'Move'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

interface MoneyDialogProps {
  title: string;
  order: TableOrder;
  pending: boolean;
  onClose: () => void;
  onSubmit: (mode: PaymentMode, amount: number) => void;
}

function MoneyDialog({ title, order, pending, onClose, onSubmit }: MoneyDialogProps) {
  const suggested = Math.abs(order.balance);
  const [mode, setMode] = useState<PaymentMode>('CASH');
  const [amount, setAmount] = useState(suggested > 0 ? String(suggested) : '');
  const value = Number(amount);
  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={title} onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          <Text variant="caption">
            Total {rupees(order.amount)} · Paid {rupees(order.paid)}
          </Text>
          <FormField label="How" htmlFor="order-money-mode">
            <Select
              id="order-money-mode"
              value={mode}
              options={MODES}
              onChange={(e) => setMode(e.target.value as PaymentMode)}
            />
          </FormField>
          <FormField label="Amount" htmlFor="order-money-amount" required>
            <Input
              id="order-money-amount"
              type="number"
              inputMode="decimal"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FormField>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={pending} disabled={!(value > 0)} onClick={() => onSubmit(mode, value)}>
          Save
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

interface ReasonDialogProps {
  order: TableOrder;
  /** What the reason box starts with ("Payment not received"). */
  initialReason?: string;
  pending: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}

function ReasonDialog({
  order,
  initialReason = '',
  pending,
  onClose,
  onSubmit,
}: ReasonDialogProps) {
  const [reason, setReason] = useState(initialReason);
  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={`Reject order #${order.orderNo}`} onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          {order.paid > 0 ? (
            <Alert variant="warning">
              {rupees(order.paid)} was paid. Hand it back from the order afterwards.
            </Alert>
          ) : null}
          <FormField label="Reason (optional)" htmlFor="order-reject-reason">
            <Input
              id="order-reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={pending} onClick={() => onSubmit(reason.trim())}>
          Reject order
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

interface EditDialogProps {
  order: TableOrder;
  pending: boolean;
  onClose: () => void;
  onSubmit: (quantities: Record<string, number>) => void;
}

/** Quantities only; the server re-prices the order and says what to collect or return. */
function EditDialog({ order, pending, onClose, onSubmit }: EditDialogProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    Object.fromEntries(order.lines.map((l) => [l.sellableRef, l.quantity])),
  );
  const anyLeft = Object.values(quantities).some((q) => q > 0);
  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={`Edit order #${order.orderNo}`} onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          {order.lines.map((line) => (
            <FormField
              key={line.sellableRef}
              label={lineLabel(line)}
              htmlFor={`edit-${line.sellableRef}`}
              hint="0 removes the item"
            >
              <Input
                id={`edit-${line.sellableRef}`}
                type="number"
                min="0"
                max="20"
                value={String(quantities[line.sellableRef] ?? 0)}
                onChange={(e) =>
                  setQuantities((q) => ({
                    ...q,
                    [line.sellableRef]: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
              />
            </FormField>
          ))}
          {!anyLeft ? (
            <Text variant="caption">Reject the order instead of removing every item.</Text>
          ) : null}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={pending} disabled={!anyLeft} onClick={() => onSubmit(quantities)}>
          Save changes
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

interface GroupDialogProps {
  title: string;
  confirmLabel: string;
  tableName: string;
  groups: TableGroup[];
  pending: boolean;
  /** The sessions could not be read, so an empty list does not mean there are none. */
  loadError: Error | null;
  onClose: () => void;
  onSubmit: (groupId: string) => void;
}

function GroupDialog({
  title,
  confirmLabel,
  tableName,
  groups,
  pending,
  loadError,
  onClose,
  onSubmit,
}: GroupDialogProps) {
  const [groupId, setGroupId] = useState('');
  const options = groups.map((g) => ({
    value: g.id,
    label: [guestName(g), g.customerPhone].filter(Boolean).join(' · '),
  }));
  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={title} onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          {loadError ? (
            <Alert variant="danger">{errorText(loadError)}</Alert>
          ) : !pending && !options.length ? (
            <Text>No other open session at {tableName}.</Text>
          ) : (
            <FormField label="Into session" htmlFor="order-target-group">
              <Select
                id="order-target-group"
                value={groupId}
                options={options}
                onChange={(e) => setGroupId(e.target.value)}
              />
            </FormField>
          )}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={pending} disabled={!groupId} onClick={() => onSubmit(groupId)}>
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
