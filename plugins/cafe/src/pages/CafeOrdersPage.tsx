import { useMemo, useState } from 'react';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CardHeader,
  CenteredLoader,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Stack,
  Switch,
  Tabs,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import {
  useTableGroupsQuery,
  useTableOrderAction,
  useTableOrderKitchenQuery,
  useTableOrderKotMutation,
  useTableOrderQueueQuery,
} from '../queries/tableOrders';
import { NotPrintedError } from '@inventory-platform/product/print';
import { printOrder, reprintBill, type PrintOrderOptions } from '../lib/printOrder';
import { groupByTable, lineLabel, rupees, waitingIds } from '../lib/tableOrderView';
import { guestName } from '../lib/tableBoardView';
import { useNewOrderSound } from '../lib/useNewOrderSound';
import { PaymentDialog } from '../ui/PaymentDialog';
import { TableBoard } from '../ui/TableBoard';
import { TableOrderCard, type TableOrderAction } from '../ui/TableOrderCard';
import type { PaymentMode, TableGroup, TableOrder, TableOrderPayInput } from '../types/tableOrders';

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

type Dialog = {
  action: Exclude<
    TableOrderAction,
    'kot' | 'merge' | 'close' | 'print' | 'delivered' | 'undo' | 'reprintKot' | 'reprintBill'
  >;
  order: TableOrder;
} | null;

/** The session a merge takes away, from an order or from a table's panel. */
interface MergeSource {
  groupId: string;
  tableId: string;
  tableName: string;
  name: string;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

export function CafeOrdersPage() {
  const notify = useNotify;
  const queue = useTableOrderQueueQuery();
  const orders = useMemo(() => queue.data ?? [], [queue.data]);
  const { soundOn, setSoundOn } = useNewOrderSound(queue.data ? waitingIds(orders) : undefined);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [merging, setMerging] = useState<MergeSource | null>(null);
  const [closing, setClosing] = useState<TableOrder | null>(null);
  // Orders whose ticket was punched but did not print; "Print ticket again" prints them.
  const [unprinted, setUnprinted] = useState<Record<string, PrintOrderOptions>>({});
  const [tab, setTab] = useState('tables');
  const kitchen = useTableOrderKitchenQuery();
  const cooking = kitchen.data?.cooking ?? [];
  const delivered = kitchen.data?.delivered ?? [];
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
    merge.isPending ||
    close.isPending ||
    markDelivered.isPending ||
    undoDelivered.isPending;

  const attempt = (work: Promise<unknown>, done: string) =>
    work.then(
      () => {
        notify.success(done);
        setDialog(null);
        setMerging(null);
      },
      (error: unknown) => notify.error(errorText(error)),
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
      const done = `Order #${order.orderNo} sent to the kitchen`;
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
      void attempt(markDelivered.mutateAsync(order.id), `Order #${order.orderNo} delivered`);
    } else if (action === 'undo') {
      void attempt(undoDelivered.mutateAsync(order.id), `Order #${order.orderNo} is cooking again`);
    } else if (action === 'close') {
      setClosing(order);
    } else if (action === 'merge') {
      const { groupId, tableId, tableName, customerName } = order;
      setMerging({ groupId, tableId, tableName, name: customerName ?? 'Guest' });
    } else {
      setDialog({ action, order });
    }
  };

  const grid = (list: TableOrder[]) => (
    <Box className={productChrome.cafeOrdersGrid} aria-live="polite">
      {groupByTable(list).map((table) => (
        <Card key={table.tableName} role="region" aria-label={table.tableName}>
          <CardHeader>
            <Box className={productChrome.cafeQrCardHead}>
              <Text as="h2" variant="title">
                {table.tableName}
              </Text>
              <Badge>
                {table.orders.length} {table.orders.length === 1 ? 'order' : 'orders'}
              </Badge>
            </Box>
          </CardHeader>
          <CardBody>
            {table.orders.map((order) => (
              <TableOrderCard
                key={order.id}
                order={order}
                busy={busy}
                printPending={order.id in unprinted}
                onAction={onAction}
              />
            ))}
          </CardBody>
        </Card>
      ))}
    </Box>
  );

  const sentPanel = (list: TableOrder[], empty: string) => {
    if (kitchen.isPending) return <CenteredLoader />;
    if (kitchen.isError) return <Alert variant="danger">{errorText(kitchen.error)}</Alert>;
    return list.length ? grid(list) : <EmptyState title={empty} />;
  };

  return (
    <Stack gap="lg">
      <PageHeader
        title="Dine In"
        description="Tap a table to sell on it. An order from a guest's phone reaches the kitchen only when you print its ticket."
        actions={
          <Switch
            label="Sound for new orders"
            checked={soundOn}
            onChange={(e) => setSoundOn(e.target.checked)}
          />
        }
      />
      <ConfirmDialog
        open={closing !== null}
        title="Close session?"
        message={
          closing ? `Close ${closing.customerName}'s session? Waiting orders are rejected.` : ''
        }
        confirmLabel="Close session"
        loading={close.isPending}
        onCancel={() => setClosing(null)}
        onConfirm={() => {
          if (closing) void attempt(close.mutateAsync(closing.groupId), 'Session closed');
          setClosing(null);
        }}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            value: 'tables',
            label: 'Tables',
            panel: (
              <TableBoard
                orders={orders}
                cooking={cooking}
                ordersError={queue.error}
                busy={busy}
                printPending={(orderId) => orderId in unprinted}
                onAction={onAction}
                onMerge={(session, table) =>
                  setMerging({
                    groupId: session.groupId,
                    tableId: table.id,
                    tableName: table.name,
                    name: guestName(session),
                  })
                }
                onFree={(groupId) => void attempt(close.mutateAsync(groupId), 'Table freed')}
              />
            ),
          },
          {
            value: 'new',
            label: `New (${orders.length})`,
            panel: (
              <Stack gap="md">
                {queue.isPending ? <CenteredLoader /> : null}
                {queue.isError ? <Alert variant="danger">{errorText(queue.error)}</Alert> : null}
                {queue.isSuccess && !orders.length ? (
                  <EmptyState
                    title="No orders waiting"
                    description="New orders from your tables appear here."
                  />
                ) : null}
                {grid(orders)}
              </Stack>
            ),
          },
          {
            value: 'cooking',
            label: `Cooking (${cooking.length})`,
            panel: sentPanel(cooking, 'Nothing cooking'),
          },
          {
            value: 'delivered',
            label: `Delivered (${delivered.length})`,
            panel: sentPanel(delivered, 'Nothing delivered in the last 24 hours'),
          },
        ]}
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
          title={`Merge ${merging.name}'s session`}
          confirmLabel="Merge"
          tableName={merging.tableName}
          groups={otherSessions(merging)}
          pending={busy || groups.isPending}
          loadError={groups.data ? null : groups.error}
          onClose={() => setMerging(null)}
          onSubmit={(groupId) =>
            attempt(
              merge.mutateAsync({ groupId: merging.groupId, intoGroupId: groupId }),
              'Sessions merged',
            )
          }
        />
      ) : null}
    </Stack>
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
  pending: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}

function ReasonDialog({ order, pending, onClose, onSubmit }: ReasonDialogProps) {
  const [reason, setReason] = useState('');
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
