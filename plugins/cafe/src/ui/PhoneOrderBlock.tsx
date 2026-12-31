import { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { CustomerBalanceTag } from '@inventory-platform/product';
import {
  Alert,
  Badge,
  Box,
  Button,
  Icon,
  Inline,
  Input,
  SegmentedControl,
  Stack,
  Text,
  cn,
  productChrome,
} from '@inventory-platform/ui-kit';
import {
  HOLD_LABEL,
  balanceText,
  claimText,
  extrasText,
  orderTime,
  owesMoneyBack,
  paidHowText,
  rupees,
} from '../lib/tableOrderView';
import type { PaymentMode, TableOrder, TableOrderPayInput } from '../types/tableOrders';
import type { TableOrderAction } from './boardActions';
import { BoardMenu, type BoardMenuItem } from './BoardMenu';

interface PhoneOrderBlockProps {
  order: TableOrder;
  busy: boolean;
  /** A KOT went through but its ticket never reached paper (this session only). */
  printPending?: boolean;
  /**
   * Its food is on the guest's shared bill, whose lines and Served the panel shows already: the
   * block is one line with its tickets (H2).
   */
  onSharedBill?: boolean;
  /** Another guest at the table it could move to. */
  canMove?: boolean;
  onAction: (action: TableOrderAction, order: TableOrder) => void;
  onConfirmPayment: (order: TableOrder, input: TableOrderPayInput) => Promise<boolean>;
}

/** The ways a guest pays from their phone first: UPI is the usual one. */
const CHECK_MODES: { value: PaymentMode; label: string }[] = [
  { value: 'UPI', label: 'UPI' },
  { value: 'CASH', label: 'Cash' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK', label: 'Bank' },
];

/** The order's state in the board's words (cafe-dine-in-ux F1, G4). */
function stateWord(order: TableOrder): string {
  if (order.status === 'REJECTED') return 'Rejected';
  if (order.kotPending) return 'Sending did not finish';
  if (order.status === 'SENT') return order.deliveredAt ? 'Served' : 'In kitchen';
  if (order.status === 'CUSTOMER_SAYS_PAID') return 'Check payment';
  if (order.status === 'AWAITING_PAYMENT') return 'Not paid yet';
  return 'Waiting for you';
}

/**
 * One order a guest placed from their phone, at the top of the order panel's order side
 * (cafe-dine-in-ux H2): when, what, its Bill line and every action today's Phone orders card had.
 * A claimed payment is checked right here: how, how much, Confirm or Not received.
 */
export function PhoneOrderBlock({
  order,
  busy,
  printPending = false,
  onSharedBill = false,
  canMove = false,
  onAction,
  onConfirmPayment,
}: PhoneOrderBlockProps) {
  // A SENT order whose bill write failed is still the cashier's: retry the KOT or reject it.
  const open = order.status !== 'REJECTED' && (order.status !== 'SENT' || order.kotPending);
  const sent = order.status === 'SENT' && !order.kotPending;
  const claim = order.status === 'CUSTOMER_SAYS_PAID';
  const holdLabel = open ? HOLD_LABEL[order.holdState] : undefined;
  // Paid in full: the same press makes the bill.
  const withBill = order.paid > 0 && order.balance <= 0;
  const takeAway = order.orderType === 'TAKE_AWAY';
  const act = (action: TableOrderAction) => () => onAction(action, order);
  // Money to give back is a button. Otherwise it stays one tap away in More while anything is
  // paid, so a payment saved under the wrong mode can still be taken back and entered again.
  // Once billed, money goes back only as a return. While a failed bill can be retried it stays in
  // the drawer: reject the order first.
  const canHandBack = order.paid > 0 && !order.billed && !(order.kotPending && withBill);
  const handBackButton = canHandBack && owesMoneyBack(order);
  const paidHow = paidHowText(order);
  const sendable = order.status === 'READY' || order.kotPending;
  const time = order.createdAt ? orderTime(order.createdAt) : '';

  const more: BoardMenuItem[] = [
    ...(canHandBack && !handBackButton
      ? [{ id: 'refund', label: 'Hand back money', onSelect: act('refund'), disabled: busy }]
      : []),
    ...(open && canMove
      ? [{ id: 'move', label: 'Move to another guest', onSelect: act('move'), disabled: busy }]
      : []),
    ...(open ? [{ id: 'reject', label: 'Reject', onSelect: act('reject'), disabled: busy }] : []),
    ...(sent && !printPending
      ? [{ id: 'kot', label: 'Reprint KOT', onSelect: act('reprintKot'), disabled: busy }]
      : []),
    ...(sent && order.billed && order.purchaseId
      ? [{ id: 'bill', label: 'Reprint bill', onSelect: act('reprintBill'), disabled: busy }]
      : []),
    ...(sent && order.deliveredAt && !onSharedBill
      ? [{ id: 'undo', label: 'Not served yet', onSelect: act('undo'), disabled: busy }]
      : []),
  ];
  const menu = more.length ? (
    <BoardMenu label={`More for order ${order.orderNo}`} text="More" items={more} />
  ) : null;

  const head = (
    <Inline gap="sm" justify="between" align="center" className={productChrome.cafePhoneHead}>
      <Text as="h3" weight="semibold" className={productChrome.cafePhoneTitle}>
        <Icon icon={Smartphone} size={16} strokeWidth={2} aria-hidden />
        {`Phone order #${order.orderNo}${time ? ` · ${time}` : ''}`}
      </Text>
      <Text
        as="span"
        variant="caption"
        weight="semibold"
        className={cn(open && !sent && productChrome.cafeTableLineNeeds)}
      >
        {stateWord(order)}
      </Text>
    </Inline>
  );

  // Already on the shared bill: its lines are there; only its tickets are left to it.
  if (onSharedBill && sent) {
    return (
      <Box
        as="article"
        className={cn(productChrome.cafePhoneBlock, productChrome.cafePhoneBlockShort)}
        aria-label={`Phone order ${order.orderNo}`}
      >
        {head}
        <Inline gap="xs" justify="between" align="center">
          <Text variant="caption" color="secondary">
            On the bill below
          </Text>
          <Inline gap="xs">
            {printPending ? (
              <Button size="sm" disabled={busy} onClick={act('print')}>
                Print ticket again
              </Button>
            ) : null}
            {menu}
          </Inline>
        </Inline>
      </Box>
    );
  }

  return (
    <Box
      as="article"
      className={productChrome.cafePhoneBlock}
      aria-label={`Phone order ${order.orderNo}`}
    >
      {head}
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
              customerName={order.existingCustomerName ?? order.customerName}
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

      {/* The Bill line: what is owed, claimed or paid (F1, G5). */}
      <Text className={productChrome.cafeTableLine}>
        <Text as="span" color="secondary">
          Bill:
        </Text>{' '}
        <Text
          as="span"
          weight="semibold"
          className={cn(
            claim && productChrome.cafeTableLineNeeds,
            paidHow && !claim && productChrome.cafeTableLinePaid,
          )}
        >
          {claim
            ? claimText(order)
            : order.billed && order.balance > 0
            ? 'Billed'
            : paidHow && order.balance === 0
            ? paidHow
            : `${balanceText(order)} · total ${rupees(order.amount)}`}
        </Text>
      </Text>
      {paidHow && order.balance !== 0 && !claim ? <Text variant="caption">{paidHow}</Text> : null}
      {order.voucherCode ? (
        <Text variant="caption">
          Voucher {order.voucherCode}: {rupees(order.voucherDiscount ?? 0)} off
        </Text>
      ) : null}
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
      {withBill && order.status === 'READY' && !order.kotPending ? (
        <Text variant="caption">Paid in full: sending also prints the bill.</Text>
      ) : null}
      {order.status === 'AWAITING_PAYMENT' ? (
        <Text variant="caption">Pay first: take the payment, then send it to the kitchen.</Text>
      ) : null}

      {claim ? (
        <CheckPayment
          order={order}
          busy={busy}
          onConfirm={(input) => onConfirmPayment(order, input)}
          onNotReceived={act('notReceived')}
        />
      ) : null}

      <Inline gap="xs" flexWrap>
        {open && sendable ? (
          <Button size="sm" disabled={busy} onClick={act('kot')}>
            {/* The words of the table cards (G4); the press still prints the ticket. */}
            {order.kotPending ? 'Send to kitchen again' : 'Accept & send to kitchen'}
          </Button>
        ) : null}
        {open && !claim ? (
          <Button
            size="sm"
            variant={order.status === 'AWAITING_PAYMENT' ? 'solid' : 'outline'}
            disabled={busy}
            onClick={act('pay')}
          >
            Add payment
          </Button>
        ) : null}
        {open ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={act('edit')}>
            Edit
          </Button>
        ) : null}
        {/* Not on a shared bill, so the guest's own Served does not reach it from the panel. */}
        {sent && !order.deliveredAt ? (
          <Button size="sm" disabled={busy} onClick={act('delivered')}>
            Served
          </Button>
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
        {menu}
      </Inline>
    </Box>
  );
}

interface CheckPaymentProps {
  order: TableOrder;
  busy: boolean;
  onConfirm: (input: TableOrderPayInput) => Promise<boolean>;
  onNotReceived: () => void;
}

/**
 * Check payment (H2): the guest says they paid; the cashier looks at the shop's UPI app or the
 * cash drawer and confirms how and how much, as Add payment would save it, or says it did not come.
 */
function CheckPayment({ order, busy, onConfirm, onNotReceived }: CheckPaymentProps) {
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [amount, setAmount] = useState(order.balance > 0 ? String(order.balance) : '');
  const [saving, setSaving] = useState(false);
  const value = Number(amount.replace(/,/g, '').trim());
  const id = `check-amount-${order.id}`;
  return (
    <Box
      role="group"
      aria-label={`Check payment for order ${order.orderNo}`}
      className={productChrome.cafePhoneCheck}
    >
      <Text weight="semibold">{`Did ${rupees(value > 0 ? value : 0)} come in?`}</Text>
      <Inline gap="sm" align="center" flexWrap>
        <SegmentedControl
          size="sm"
          aria-label="How it was paid"
          value={mode}
          onChange={setMode}
          options={CHECK_MODES}
        />
        <Input
          id={id}
          aria-label="Amount received"
          className={productChrome.cafePhoneCheckAmount}
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Inline>
      <Inline gap="xs" flexWrap>
        <Button
          size="sm"
          loading={saving}
          disabled={busy || !(value > 0)}
          onClick={() => {
            setSaving(true);
            void onConfirm({ legs: [{ mode, amount: value }] }).finally(() => setSaving(false));
          }}
        >
          Confirm
        </Button>
        <Button size="sm" variant="outline" disabled={busy || saving} onClick={onNotReceived}>
          Not received
        </Button>
      </Inline>
    </Box>
  );
}
