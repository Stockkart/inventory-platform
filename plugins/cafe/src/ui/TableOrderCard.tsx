import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { CustomerBalanceTag } from '@inventory-platform/product';
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  DropdownMenu,
  Icon,
  Inline,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import {
  HOLD_LABEL,
  STATUS_LABEL,
  balanceText,
  extrasText,
  orderTime,
  owesMoneyBack,
  paidBreakdownText,
  rupees,
} from '../lib/tableOrderView';
import type { TableOrder } from '../types/tableOrders';

export type TableOrderAction =
  | 'pay'
  | 'refund'
  | 'edit'
  | 'reject'
  | 'move'
  | 'merge'
  | 'close'
  | 'kot'
  | 'print'
  | 'delivered'
  | 'undo'
  | 'reprintKot'
  | 'reprintBill';

interface TableOrderCardProps {
  order: TableOrder;
  busy: boolean;
  /** A KOT went through but its ticket never reached paper (this session only). */
  printPending?: boolean;
  onAction: (action: TableOrderAction, order: TableOrder) => void;
}

function badgeVariant(status: TableOrder['status']) {
  if (status === 'READY') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'SENT') return 'info';
  return 'warning';
}

/** One guest order as a ticket: who, what, the money line, then the cashier's actions. */
export function TableOrderCard({
  order,
  busy,
  printPending = false,
  onAction,
}: TableOrderCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  // A SENT order whose bill write failed is still the cashier's: retry the KOT or reject it.
  const open = order.status !== 'REJECTED' && (order.status !== 'SENT' || order.kotPending);
  const holdLabel = open ? HOLD_LABEL[order.holdState] : undefined;
  const sent = order.status === 'SENT' && !order.kotPending;
  // Paid in full: the same press makes the bill.
  const withBill = order.paid > 0 && order.balance <= 0;
  const takeAway = order.orderType === 'TAKE_AWAY';
  const { counter } = order;
  const who = order.customerName || 'Guest';
  const act = (action: TableOrderAction) => () => onAction(action, order);
  // Money to give back is a button. Otherwise it stays one tap away in More while anything is
  // paid, so a payment saved under the wrong mode can still be taken back and entered again.
  // Once billed, money goes back only as a return. While a failed bill can be retried it stays in
  // the drawer: reject the order first.
  const canHandBack = order.paid > 0 && !order.billed && !(order.kotPending && withBill);
  const handBackButton = canHandBack && owesMoneyBack(order);
  const onABill = order.billed && order.balance > 0;
  const moneyState = counter
    ? order.tableBillPaid
      ? 'Paid'
      : "On the table's bill"
    : onABill
    ? 'Billed'
    : balanceText(order);
  const paidHow = paidBreakdownText(order);
  const more = [
    ...(canHandBack && !handBackButton
      ? [{ id: 'refund', label: 'Hand back money', onSelect: act('refund'), disabled: busy }]
      : []),
    ...(open
      ? [
          { id: 'move', label: 'Move to another session', onSelect: act('move'), disabled: busy },
          { id: 'merge', label: 'Merge session', onSelect: act('merge'), disabled: busy },
          { id: 'reject', label: 'Reject', onSelect: act('reject'), disabled: busy },
          { id: 'close', label: 'Close session', onSelect: act('close'), disabled: busy },
        ]
      : []),
  ];

  return (
    <Box
      as="article"
      className={productChrome.cafeOrderTicket}
      aria-label={`Order ${order.orderNo} for ${order.tableName}`}
    >
      <Inline gap="sm" justify="between" align="start">
        <Inline gap="sm">
          <Avatar name={who} size="md" />
          <Stack gap="none">
            <Text as="h3" weight="semibold">
              {counter && order.tokenNo ? `Token ${order.tokenNo}` : `#${order.orderNo}`} · {who}
            </Text>
            <Text variant="caption">
              {counter ? 'Counter order' : order.customerPhone}
              {order.createdAt ? ` · Ordered ${orderTime(order.createdAt)}` : ''}
            </Text>
          </Stack>
        </Inline>
        <Badge variant={badgeVariant(order.status)}>
          {sent ? (order.deliveredAt ? 'Delivered' : 'Cooking') : STATUS_LABEL[order.status]}
        </Badge>
      </Inline>
      {order.existingCustomerId || holdLabel || takeAway ? (
        <Inline gap="xs" flexWrap>
          {takeAway ? <Badge variant="warning">Take away</Badge> : null}
          {order.existingCustomerId ? (
            <Badge variant="info">
              Existing customer
              {order.existingCustomerName ? `: ${order.existingCustomerName}` : ''}
            </Badge>
          ) : null}
          {order.existingCustomerId ? (
            <CustomerBalanceTag
              key={order.existingCustomerId}
              customerId={order.existingCustomerId}
              customerName={order.existingCustomerName ?? who}
              showPurchases
            />
          ) : null}
          {holdLabel ? <Badge>{holdLabel}</Badge> : null}
        </Inline>
      ) : null}

      <Box as="ul" aria-label="Items" className={productChrome.cafeOrderLines}>
        {order.lines.map((line, index) => (
          <Inline as="li" key={`${line.sellableRef}-${index}`} gap="sm" justify="between">
            <Stack gap="none">
              <Text>
                <Text as="span" weight="semibold">
                  {line.quantity} ×
                </Text>{' '}
                {line.name}
                {line.note ? ` (${line.note})` : ''}
              </Text>
              {line.extras?.length ? <Text variant="caption">{extrasText(line)}</Text> : null}
            </Stack>
            <Text>{rupees(line.lineTotal)}</Text>
          </Inline>
        ))}
      </Box>

      <Box className={productChrome.cafeOrderTotals}>
        <Inline gap="md">
          <Text variant="caption">Total {rupees(order.amount)}</Text>
          {counter ? null : <Text variant="caption">Paid {rupees(order.paid)}</Text>}
        </Inline>
        {/* Money of a billed order is settled on its bill, not here; a counter order's always is. */}
        <Text weight="bold">{moneyState}</Text>
      </Box>
      {order.voucherCode ? (
        <Text variant="caption">
          Voucher {order.voucherCode}: {rupees(order.voucherDiscount ?? 0)} off
        </Text>
      ) : null}
      {paidHow ? <Text variant="caption">Paid by {paidHow}</Text> : null}
      {order.rejectReason ? <Text variant="caption">Reason: {order.rejectReason}</Text> : null}

      {order.soldOut && order.status !== 'REJECTED' ? (
        <Alert variant="warning">
          Sold out after payment. Refund {rupees(order.paid)} or reject the order.
        </Alert>
      ) : null}
      {order.kotPending ? (
        <Text variant="caption">
          {withBill
            ? 'Bill not made. Retry, or reject the order.'
            : 'The kitchen ticket did not finish. Retry the KOT, or reject the order.'}
        </Text>
      ) : null}
      {order.status === 'AWAITING_PAYMENT' || order.status === 'CUSTOMER_SAYS_PAID' ? (
        <Text variant="caption">
          Pay first: confirm the payment, then the kitchen ticket can be printed.
        </Text>
      ) : null}

      <Inline gap="xs" flexWrap>
        {open ? (
          <>
            <Button
              size="sm"
              disabled={busy || !(order.status === 'READY' || order.kotPending)}
              onClick={act('kot')}
            >
              {`${order.kotPending ? 'Retry' : 'Print'} KOT${withBill ? ' + bill' : ''}`}
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={act('pay')}>
              Add payment
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={act('edit')}>
              Edit
            </Button>
          </>
        ) : null}
        {sent ? (
          <>
            {order.deliveredAt ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={act('undo')}>
                Undo delivered
              </Button>
            ) : (
              <Button size="sm" disabled={busy} onClick={act('delivered')}>
                Delivered
              </Button>
            )}
            {!printPending ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={act('reprintKot')}>
                Reprint KOT
              </Button>
            ) : null}
            {order.billed && order.purchaseId ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={act('reprintBill')}>
                Reprint bill
              </Button>
            ) : null}
          </>
        ) : null}
        {printPending ? (
          <Button size="sm" disabled={busy} onClick={act('print')}>
            Print ticket again
          </Button>
        ) : null}
        {handBackButton ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={act('refund')}>
            Hand back money
          </Button>
        ) : null}
        {more.length ? (
          <DropdownMenu
            open={menuOpen}
            onOpenChange={setMenuOpen}
            items={more}
            trigger={
              <Button
                size="sm"
                variant="ghost"
                aria-label="More actions"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                leftIcon={<Icon icon={MoreHorizontal} size="sm" aria-hidden />}
              >
                More
              </Button>
            }
          />
        ) : null}
      </Inline>
    </Box>
  );
}
