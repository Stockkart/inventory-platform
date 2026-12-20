import { Badge, Box, Button, Inline, Stack, Text } from '@inventory-platform/ui-kit';
import { HOLD_LABEL, STATUS_LABEL, balanceText, rupees } from '../lib/tableOrderView';
import type { TableOrder } from '../types/tableOrders';

export type TableOrderAction =
  | 'pay'
  | 'refund'
  | 'edit'
  | 'reject'
  | 'move'
  | 'merge'
  | 'close'
  | 'kot';

interface TableOrderCardProps {
  order: TableOrder;
  busy: boolean;
  onAction: (action: TableOrderAction, order: TableOrder) => void;
}

function badgeVariant(status: TableOrder['status']) {
  if (status === 'READY') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'SENT') return 'info';
  return 'warning';
}

export function TableOrderCard({ order, busy, onAction }: TableOrderCardProps) {
  const open = order.status !== 'REJECTED' && order.status !== 'SENT';
  const act = (action: TableOrderAction) => () => onAction(action, order);

  return (
    <Box as="article" aria-label={`Order ${order.orderNo} for ${order.tableName}`}>
      <Stack gap="sm">
        <Inline gap="sm" justify="between" flexWrap>
          <Text as="h3" variant="heading4">
            #{order.orderNo} · {order.customerName}
          </Text>
          <Badge variant={badgeVariant(order.status)}>{STATUS_LABEL[order.status]}</Badge>
        </Inline>
        <Inline gap="sm" flexWrap>
          <Text variant="caption">{order.customerPhone}</Text>
          {order.existingCustomerId ? (
            <Badge variant="info">
              Existing customer
              {order.existingCustomerName ? `: ${order.existingCustomerName}` : ''}
            </Badge>
          ) : null}
          {open ? <Badge>{HOLD_LABEL[order.holdState]}</Badge> : null}
        </Inline>

        <Stack gap="xs" as="ul" aria-label="Items">
          {order.lines.map((line, index) => (
            <Inline as="li" key={`${line.sellableRef}-${index}`} gap="sm" justify="between">
              <Text>
                {line.quantity} × {line.name}
                {line.note ? ` (${line.note})` : ''}
              </Text>
              <Text>{rupees(line.unitPrice * line.quantity)}</Text>
            </Inline>
          ))}
        </Stack>

        <Inline gap="md" flexWrap>
          <Text>Total {rupees(order.amount)}</Text>
          <Text>Paid {rupees(order.paid)}</Text>
          <Text weight="semibold">{balanceText(order)}</Text>
        </Inline>
        {order.rejectReason ? <Text variant="caption">Reason: {order.rejectReason}</Text> : null}

        <Inline gap="xs" flexWrap>
          {open ? (
            <>
              <Button size="sm" disabled={busy || order.status !== 'READY'} onClick={act('kot')}>
                Print KOT
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={act('pay')}>
                Add payment
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={act('edit')}>
                Edit
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={act('move')}>
                Move
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={act('merge')}>
                Merge session
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={act('reject')}>
                Reject
              </Button>
            </>
          ) : null}
          {order.paid > 0 ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={act('refund')}>
              Hand back money
            </Button>
          ) : null}
          {open ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={act('close')}>
              Close session
            </Button>
          ) : null}
        </Inline>
        {order.status === 'AWAITING_PAYMENT' || order.status === 'CUSTOMER_SAYS_PAID' ? (
          <Text variant="caption">
            Pay first: confirm the payment, then the kitchen ticket can be printed.
          </Text>
        ) : null}
      </Stack>
    </Box>
  );
}
