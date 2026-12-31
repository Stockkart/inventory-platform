import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Banknote, ChevronDown, ChevronUp, Smartphone } from 'lucide-react';
import { useNavigate } from 'react-router';
import { cartApi, tableCheckoutHref } from '@inventory-platform/product';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Box,
  Button,
  CenteredLoader,
  Checkbox,
  Icon,
  Input,
  Modal,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import {
  TENDER_LABEL,
  amountToCollect,
  billBreakdown,
  breakdownAmountText,
  cashQuickAmounts,
  changeDue,
  paidMessage,
  parseCash,
  payAmountText,
  payLines,
  payPayload,
  readPrintBill,
  savePrintBill,
  staysTaken,
  unsentCount,
  type PayTender,
} from '../lib/paySheet';
import { cafeTablesApi } from '../api/cafe-tables.api';
import { printRound, reprintBill } from '../lib/printOrder';
import { usePunchMutation } from '../queries/hooks';
import type { CafeOrderType } from '../types/kot';
import { guestName } from '../lib/tableBoardView';
import { OrderLineList } from './OrderLineList';
import { cafeTableKeys } from '../queries/keys';
import type { BoardSession, BoardTable } from '../types/tables';

interface PaySheetProps {
  table: BoardTable;
  /** A session with a bill; the board opens the sheet for no other. */
  session: BoardSession;
  multiple: boolean;
  /**
   * A counter bill on plain Sell, not a table's: "Split / Credit" opens the plain checkout page,
   * and there is no table to keep for its food.
   */
  counter?: boolean;
  /** How unsent items go to the kitchen when paying sends them first (I8): the counter's choice. */
  orderType?: CafeOrderType;
  /** The sale is saved; the sheet may still be printing (Sell leaves for the board on close, C3). */
  onPaid?: () => void;
  onClose: () => void;
}

const CASH_BUTTON_ID = 'cafe-pay-cash';
const CASH_INPUT_ID = 'cafe-pay-cash-received';
const KEY_TENDER: Record<string, PayTender> = { '1': 'CASH', '2': 'ONLINE' };
const TENDER_ICON = { CASH: Banknote, ONLINE: Smartphone } as const;
const TENDER_CAPTION: Record<PayTender, string> = { CASH: '', ONLINE: 'UPI or card' };

const messageOf = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/**
 * Settles a table's bill over the board, or over Sell on that table (C1): Cash or Online takes the
 * whole amount in one tap (cafe-dine-in-ux B2). It makes the payment page's two calls, bill to PENDING and then
 * COMPLETED (B7).
 */
export function PaySheet({
  table,
  session,
  multiple,
  counter = false,
  orderType = 'DINE_IN',
  onPaid,
  onClose,
}: PaySheetProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notify = useNotify;
  const purchaseId = session.purchaseId ?? '';
  const who = counter ? session.customerName?.trim() : guestName(session);
  const title = who ? `Pay · ${table.name} · ${who}` : `Pay · ${table.name}`;

  // Read when the sheet opens: the amount shown is the amount charged (B-R4).
  const bill = useQuery({
    queryKey: ['cafe', 'pay-sheet-bill', purchaseId],
    queryFn: () => cartApi.get(purchaseId),
    enabled: purchaseId !== '',
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const [printBill, setPrintBill] = useState(readPrintBill);
  const [saving, setSaving] = useState<PayTender | 'more' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<'pay' | 'printing' | 'notPrinted'>('pay');
  const [reprinting, setReprinting] = useState(false);
  /** Cash tapped: the "Cash received" step, which shows the change before it is saved. */
  const [cashStep, setCashStep] = useState(false);
  const [cashText, setCashText] = useState('');
  const [showItems, setShowItems] = useState(false);
  // State lags a second tap in the same tick; the ref does not (B9).
  const busy = useRef(false);

  const data = bill.data;
  const amount = data ? amountToCollect(data) : 0;
  const open = data ? data.status === 'CREATED' || data.status === 'PENDING' : false;
  const canPay = open && amount > 0;
  const unsent = unsentCount(data?.items);
  const lines = payLines(data?.items);

  // Items not sent yet go to the kitchen first: a paid bill can no longer be sent (I8).
  const punch = usePunchMutation(purchaseId);
  const sendsFirst = canPay && unsent > 0;

  /**
   * The tickets this sheet's Send & pay made. They print with the bill, as one document after the
   * payment (I9), or on their own when the payment then fails: the kitchen has the order either way.
   */
  const sentKots = useRef<string[]>([]);

  /** Sends the new items; false when the kitchen did not get them. */
  const sendFirst = async (): Promise<boolean> => {
    try {
      const tickets = await punch.mutateAsync({ orderType });
      sentKots.current = [...sentKots.current, ...tickets.map((ticket) => ticket.kotId)];
      return true;
    } catch (failure) {
      setError(
        `Not sent to the kitchen, so the payment was not taken. ${messageOf(
          failure,
          'Try again.',
        )}`,
      );
      return false;
    }
  };

  const refreshBoard = () => queryClient.invalidateQueries({ queryKey: cafeTableKeys.board() });

  /** The bill ready for payment; true when this call moved it there. */
  const startPayment = async (): Promise<boolean> => {
    if (!data || data.status === 'PENDING') return false;
    const pending = await cartApi.updateStatus({
      purchaseId,
      status: 'PENDING',
      paymentMethod: 'CASH',
    });
    if (typeof pending?.grandTotal === 'number' && amountToCollect(pending) !== amount) {
      await cartApi.updateStatus({ purchaseId, status: 'CREATED', paymentMethod: 'CASH' });
      throw new Error('This bill changed. Check the new total and pay again.');
    }
    return true;
  };

  const print = async () => {
    try {
      const kots = sentKots.current;
      if (kots.length) await printRound(purchaseId, kots, printBill);
      else await reprintBill(purchaseId);
      onClose();
    } catch {
      // The sale is saved; only the paper is missing (B4).
      setPhase('notPrinted');
    }
  };

  const pay = async (tender: PayTender, change = 0) => {
    if (busy.current || !canPay) return;
    busy.current = true;
    setSaving(tender);
    setError(null);
    let moved = false;
    let sent = false;
    if (sendsFirst) {
      if (!(await sendFirst())) {
        busy.current = false;
        setSaving(null);
        return;
      }
      sent = true;
    }
    try {
      moved = await startPayment();
      await cartApi.updateStatus(payPayload(purchaseId, tender, amount));
    } catch (failure) {
      if (moved) {
        // Back to an open bill, so the table can still be opened and changed (B-R3).
        await cartApi
          .updateStatus({ purchaseId, status: 'CREATED', paymentMethod: 'CASH' })
          .catch(() => undefined);
      }
      setError(messageOf(failure, 'Payment was not saved. Try again.'));
      // The kitchen has the round: its tickets print now, without the unpaid bill.
      const kots = sentKots.current;
      if (kots.length) {
        sentKots.current = [];
        void printRound(purchaseId, kots, false).catch(() =>
          notify.error('Sent to the kitchen, but the KOT did not print. Reprint it from the bill.'),
        );
      }
      void bill.refetch();
      void refreshBoard();
      busy.current = false;
      setSaving(null);
      return;
    }
    // The board read again says whether the guest keeps the table until Served (G6). A failed
    // read only loses the hint; the next poll shows the table as it is.
    const board = counter
      ? undefined
      : await queryClient
          .fetchQuery({
            queryKey: cafeTableKeys.board(),
            queryFn: () => cafeTablesApi.board(),
            staleTime: 0,
          })
          .catch(() => undefined);
    const paid = paidMessage(table.name, amount, tender, staysTaken(board, purchaseId));
    const told = sent ? `${paid} · KOT sent` : paid;
    notify.success(change > 0 ? `${told} · return ${payAmountText(change)}` : told);
    onPaid?.();
    if (!printBill && !sentKots.current.length) return onClose();
    setPhase('printing');
    await print();
  };

  const moreOptions = async () => {
    if (busy.current || !data) return;
    busy.current = true;
    setSaving('more');
    setError(null);
    try {
      if (data.status !== 'PENDING') {
        await cartApi.updateStatus({ purchaseId, status: 'PENDING', paymentMethod: 'CASH' });
      }
      navigate(
        counter
          ? `/dashboard/checkout?purchaseId=${encodeURIComponent(purchaseId)}`
          : tableCheckoutHref({ tableId: table.id, tableName: table.name, multiple }, purchaseId),
        { state: { purchaseId } },
      );
    } catch (failure) {
      setError(messageOf(failure, 'Could not open the payment page. Try again.'));
      busy.current = false;
      setSaving(null);
    }
  };

  const openCash = () => {
    if (!canPay || saving !== null) return;
    setError(null);
    setCashText('');
    setCashStep(true);
  };
  const payRef = useRef(pay);
  const openCashRef = useRef(openCash);
  const cashStepRef = useRef(cashStep);
  useEffect(() => {
    payRef.current = pay;
    openCashRef.current = openCash;
    cashStepRef.current = cashStep;
  });
  useEffect(() => {
    if (phase !== 'pay') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const tender = KEY_TENDER[event.key];
      if (!tender || cashStepRef.current) return;
      event.preventDefault();
      if (tender === 'CASH') openCashRef.current();
      else void payRef.current(tender);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  // Focus starts on Cash once there is something to pay (B9), and on "Cash received" in its step.
  useEffect(() => {
    if (canPay && phase === 'pay') {
      document.getElementById(cashStep ? CASH_INPUT_ID : CASH_BUTTON_ID)?.focus();
    }
  }, [canPay, phase, cashStep]);

  // Paid and printing: nothing left to show unless the print fails.
  if (phase === 'printing') return null;

  if (phase === 'notPrinted') {
    return (
      <Modal open onClose={onClose} size="sm">
        <Modal.Header title={title} onClose={onClose} />
        <Modal.Body>
          <Alert variant="warning">
            {sentKots.current.length
              ? printBill
                ? 'Paid. KOT and bill not printed'
                : 'Paid. KOT not printed'
              : 'Paid. Bill not printed'}
          </Alert>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            loading={reprinting}
            onClick={() => {
              setReprinting(true);
              void print().finally(() => setReprinting(false));
            }}
          >
            Print again
          </Button>
        </Modal.Footer>
      </Modal>
    );
  }

  // Nothing closes the sheet while a payment is being saved.
  const close = saving ? undefined : onClose;
  const received = parseCash(cashText);
  // Blank means the exact amount: Cash, then Enter, pays in two presses.
  const change = received === null ? 0 : changeDue(amount, received);
  const short = received !== null && change < 0;
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <Modal open onClose={close} size="sm" phoneSheet>
      <Modal.Header title={title} onClose={close} />
      <Modal.Body>
        <Stack gap="md">
          {bill.isPending ? <CenteredLoader /> : null}
          {bill.isError ? <Alert variant="danger">{bill.error.message}</Alert> : null}
          {data ? (
            <>
              <Box className={productChrome.cafePayHead}>
                <Text as="span" variant="caption" color="secondary">
                  {data.prepaidAmount ? 'To collect' : 'To pay'}
                </Text>
                <Text as="span" weight="bold" className={productChrome.cafePayTotal}>
                  {payAmountText(amount)}
                </Text>
                {lines.length ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={productChrome.cafePaySummary}
                    aria-expanded={showItems}
                    aria-controls="cafe-pay-receipt"
                    rightIcon={
                      <Icon icon={showItems ? ChevronUp : ChevronDown} size="sm" aria-hidden />
                    }
                    onClick={() => setShowItems(!showItems)}
                  >
                    {[
                      `${itemCount} item${itemCount === 1 ? '' : 's'}`,
                      (data.taxTotal ?? 0) > 0
                        ? `incl. ${breakdownAmountText(data.taxTotal)} GST`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Button>
                ) : null}
              </Box>
              {showItems && lines.length ? (
                <Box id="cafe-pay-receipt" className={productChrome.cafePayReceipt}>
                  <OrderLineList
                    label="Items"
                    lines={lines.map((line) => ({
                      key: line.key,
                      quantity: line.quantity,
                      name: line.name,
                      detail: line.detail,
                      amount: line.amount,
                    }))}
                  />
                  <Box
                    as="dl"
                    aria-label="Bill breakdown"
                    className={productChrome.cafePayBreakdown}
                  >
                    {billBreakdown(data)
                      // The total is the big amount above; a bill paid in part keeps it here.
                      .filter((row) => row.label !== 'Total' || !!data.prepaidAmount)
                      .map((row) => (
                        <Box
                          key={row.label}
                          className={
                            row.strong
                              ? `${productChrome.cafePayBreakdownRow} ${productChrome.cafePayBreakdownStrong}`
                              : productChrome.cafePayBreakdownRow
                          }
                        >
                          <Text as="dt" color={row.strong ? undefined : 'secondary'}>
                            {row.label}
                          </Text>
                          <Text as="dd">{breakdownAmountText(row.amount)}</Text>
                        </Box>
                      ))}
                  </Box>
                </Box>
              ) : null}
              {!open ? <Alert variant="info">This bill is already closed.</Alert> : null}
              {open && amount <= 0 ? (
                <Alert variant="info">
                  Nothing left to collect. Use Split / Credit to close this bill.
                </Alert>
              ) : null}
              {sendsFirst ? (
                <Alert variant="info">
                  {unsent === 1
                    ? '1 new item goes to the kitchen when you pay.'
                    : `${unsent} new items go to the kitchen when you pay.`}
                </Alert>
              ) : null}
              {error ? <Alert variant="danger">{error}</Alert> : null}
              {cashStep ? (
                <Box
                  as="form"
                  className={productChrome.cafePayCash}
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!short) void pay('CASH', change);
                  }}
                >
                  <Text as="span" id={`${CASH_INPUT_ID}-label`} weight="semibold">
                    Cash received
                  </Text>
                  <Input
                    id={CASH_INPUT_ID}
                    aria-labelledby={`${CASH_INPUT_ID}-label`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={payAmountText(amount)}
                    value={cashText}
                    disabled={saving !== null}
                    onChange={(event) => setCashText(event.target.value)}
                  />
                  <Box
                    className={productChrome.cafePayQuick}
                    role="group"
                    aria-label="Quick amounts"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-pressed={received === null || received === amount}
                      disabled={saving !== null}
                      onClick={() => setCashText('')}
                    >
                      Exact
                    </Button>
                    {cashQuickAmounts(amount).map((note) => (
                      <Button
                        key={note}
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-pressed={received === note}
                        disabled={saving !== null}
                        onClick={() => setCashText(String(note))}
                      >
                        {payAmountText(note)}
                      </Button>
                    ))}
                  </Box>
                  <Box className={productChrome.cafePayChange} aria-live="polite">
                    <Text as="span" color="secondary">
                      {short ? 'Short by' : 'Return to guest'}
                    </Text>
                    <Text
                      as="span"
                      weight="bold"
                      className={short ? productChrome.cafePayShort : undefined}
                    >
                      {payAmountText(Math.abs(change))}
                    </Text>
                  </Box>
                  <Box className={productChrome.cafePayCashActions}>
                    <Button
                      type="button"
                      variant="ghost"
                      leftIcon={<Icon icon={ArrowLeft} size="sm" aria-hidden />}
                      disabled={saving !== null}
                      onClick={() => setCashStep(false)}
                    >
                      Back
                    </Button>
                    <Button
                      type="submit"
                      loading={saving === 'CASH'}
                      disabled={!canPay || short || saving !== null}
                    >
                      {`${sendsFirst ? 'Send & pay' : 'Confirm cash'} ${payAmountText(amount)}`}
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Box className={productChrome.cafePayTenders}>
                  {(['CASH', 'ONLINE'] as const).map((tender, index) => (
                    <Button
                      key={tender}
                      id={tender === 'CASH' ? CASH_BUTTON_ID : undefined}
                      variant={tender === 'CASH' ? 'solid' : 'outline'}
                      className={productChrome.cafePayTender}
                      aria-keyshortcuts={String(index + 1)}
                      loading={saving === tender}
                      disabled={!canPay || saving !== null}
                      onClick={() => (tender === 'CASH' ? openCash() : void pay(tender))}
                    >
                      <Icon icon={TENDER_ICON[tender]} size="lg" aria-hidden />
                      <Text as="span" weight="bold" className={productChrome.cafePayTenderName}>
                        {TENDER_LABEL[tender]}
                      </Text>
                      {TENDER_CAPTION[tender] ? (
                        <Text
                          as="span"
                          variant="caption"
                          className={productChrome.cafePayTenderCaption}
                        >
                          {TENDER_CAPTION[tender]}
                        </Text>
                      ) : null}
                    </Button>
                  ))}
                </Box>
              )}
            </>
          ) : null}
          {data ? (
            <Box className={productChrome.cafePayFoot}>
              <Checkbox
                id="cafe-pay-print-bill"
                label="Print bill"
                checked={printBill}
                disabled={saving !== null}
                onChange={(event) => {
                  setPrintBill(event.target.checked);
                  savePrintBill(event.target.checked);
                }}
              />
              <Button
                variant="ghost"
                loading={saving === 'more'}
                disabled={!data || !open || saving !== null}
                onClick={() => void moreOptions()}
              >
                Split / Credit ›
              </Button>
            </Box>
          ) : null}
        </Stack>
      </Modal.Body>
    </Modal>
  );
}
