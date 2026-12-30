import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useNavigate } from 'react-router';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  Icon,
  IconButton,
  Inline,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import { invoiceHistory } from '@inventory-platform/product';
import {
  attentionText,
  billTarget,
  guestName,
  moneyText,
  newBillHref,
  oncePerBill,
} from '../lib/tableBoardView';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';
import { TableOrderCard, type TableOrderAction } from './TableOrderCard';

/** The page's orders and actions; its dialogs and its busy state are shared with the other tabs. */
export interface TableOrderActions {
  /** The cashier's queue, every table. */
  orders: TableOrder[];
  /** Orders already in the kitchen and not delivered. */
  cooking: TableOrder[];
  ordersError: Error | null;
  busy: boolean;
  printPending: (orderId: string) => boolean;
  onAction: (action: TableOrderAction, order: TableOrder) => void;
  onMerge: (session: BoardSession, table: BoardTable) => void;
  onFree: (groupId: string) => void;
}

interface TablePanelProps extends TableOrderActions {
  table: BoardTable;
  multiple: boolean;
  onClose: () => void;
}

/** One table's sessions, for a tile that needs a choice before a bill can be opened. */
export function TablePanel({
  table,
  multiple,
  orders,
  cooking,
  ordersError,
  busy,
  printPending,
  onAction,
  onMerge,
  onFree,
  onClose,
}: TablePanelProps) {
  const navigate = useNavigate();
  const [freeing, setFreeing] = useState<BoardSession | null>(null);
  const panel = useRef<HTMLElement>(null);
  // On a phone the panel opens above the tile that was tapped; focus also scrolls to it.
  useEffect(() => panel.current?.focus(), []);

  return (
    <Box
      ref={panel}
      role="region"
      aria-label={table.name}
      tabIndex={-1}
      className={productChrome.cafeTablePanel}
    >
      <Card>
        <CardHeader>
          <Box className={productChrome.cafeQrCardHead}>
            <Text as="h2" variant="title">
              {table.name}
            </Text>
            <Inline gap="xs">
              {/* A table switched off takes no new bill; the ones it has can be finished. */}
              {multiple && table.active ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(newBillHref(table, multiple))}
                >
                  New bill
                </Button>
              ) : null}
              <IconButton size="sm" label={`Close ${table.name}`} onClick={onClose}>
                <Icon icon={X} size="sm" />
              </IconButton>
            </Inline>
          </Box>
        </CardHeader>
        <CardBody>
          {ordersError ? <Alert variant="danger">{ordersError.message}</Alert> : null}
          {!table.sessions.length ? <Text>This table is free.</Text> : null}
          {table.sessions.map((session) => {
            const bill = billTarget(table, session, multiple);
            const attention = attentionText(session);
            const paidBills = oncePerBill(
              cooking.filter((o) => o.groupId === session.groupId && o.billed && o.invoiceNo),
            );
            // With one customer per table the API puts a new bill on this session.
            const href =
              bill?.href ??
              (!multiple && table.active && table.sessions.length === 1
                ? newBillHref(table, multiple)
                : null);
            return (
              <Box
                key={session.groupId}
                role="group"
                aria-label={guestName(session)}
                className={productChrome.cafeTableSession}
              >
                <Inline gap="sm" justify="between">
                  <Text weight="semibold">{guestName(session)}</Text>
                  <Text weight="bold" color={moneyText(session) === 'Paid' ? 'success' : 'primary'}>
                    {moneyText(session)}
                  </Text>
                </Inline>
                {attention ? (
                  <Inline>
                    <Badge variant="warning">{attention}</Badge>
                  </Inline>
                ) : null}
                <Inline gap="xs" flexWrap>
                  {/* A paid bill is completed, which Sell cannot open. */}
                  {paidBills.map((order) => (
                    <Button
                      key={order.id}
                      size="sm"
                      onClick={() => {
                        const { to, state } = invoiceHistory(order.invoiceNo ?? '');
                        navigate(to, { state });
                      }}
                    >
                      {paidBills.length > 1 ? `View bill #${order.orderNo}` : 'View bill'}
                    </Button>
                  ))}
                  {href ? (
                    <Button
                      size="sm"
                      variant={bill ? 'solid' : 'outline'}
                      onClick={() => navigate(href)}
                    >
                      {bill ? 'Open bill' : 'Add items'}
                    </Button>
                  ) : null}
                  {table.sessions.length > 1 ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onMerge(session, table)}
                    >
                      Merge into...
                    </Button>
                  ) : null}
                  {session.paidOnly ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setFreeing(session)}
                    >
                      Free table
                    </Button>
                  ) : null}
                </Inline>
                <Stack gap="none">
                  {orders
                    .filter((o) => o.groupId === session.groupId && o.status !== 'REJECTED')
                    .map((order) => (
                      <TableOrderCard
                        key={order.id}
                        order={order}
                        busy={busy}
                        printPending={printPending(order.id)}
                        onAction={onAction}
                      />
                    ))}
                </Stack>
              </Box>
            );
          })}
        </CardBody>
      </Card>
      <ConfirmDialog
        open={freeing !== null}
        title={`Free ${table.name}?`}
        message={
          freeing
            ? `End ${guestName(
                freeing,
              )}'s session? Do this when the guests have left. Their paid orders stay in Cooking.`
            : ''
        }
        confirmLabel="Free table"
        onCancel={() => setFreeing(null)}
        onConfirm={() => {
          if (freeing) onFree(freeing.groupId);
          setFreeing(null);
        }}
      />
    </Box>
  );
}
