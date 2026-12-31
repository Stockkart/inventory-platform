import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, Smartphone } from 'lucide-react';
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
  Inline,
  Modal,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import {
  TENDER_LABEL,
  amountToCollect,
  paidMessage,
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
import { reprintBill } from '../lib/printOrder';
import { guestName } from '../lib/tableBoardView';
import { cafeTableKeys } from '../queries/keys';
import type { BoardSession, BoardTable } from '../types/tables';

interface PaySheetProps {
  table: BoardTable;
  /** A session with a bill; the board opens the sheet for no other. */
  session: BoardSession;
  multiple: boolean;
  /** The sale is saved; the sheet may still be printing (Sell leaves for the board on close, C3). */
  onPaid?: () => void;
  onClose: () => void;
}

const CASH_BUTTON_ID = 'cafe-pay-cash';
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
export function PaySheet({ table, session, multiple, onPaid, onClose }: PaySheetProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notify = useNotify;
  const purchaseId = session.purchaseId ?? '';
  const title = `${table.name} · ${guestName(session)}`;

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
  // State lags a second tap in the same tick; the ref does not (B9).
  const busy = useRef(false);

  const data = bill.data;
  const amount = data ? amountToCollect(data) : 0;
  const open = data ? data.status === 'CREATED' || data.status === 'PENDING' : false;
  const canPay = open && amount > 0;
  const unsent = unsentCount(data?.items);
  const lines = payLines(data?.items);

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
      await reprintBill(purchaseId);
      onClose();
    } catch {
      // The sale is saved; only the paper is missing (B4).
      setPhase('notPrinted');
    }
  };

  const pay = async (tender: PayTender) => {
    if (busy.current || !canPay) return;
    busy.current = true;
    setSaving(tender);
    setError(null);
    let moved = false;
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
      void bill.refetch();
      void refreshBoard();
      busy.current = false;
      setSaving(null);
      return;
    }
    // The board read again says whether the guest keeps the table until Served (G6). A failed
    // read only loses the hint; the next poll shows the table as it is.
    const board = await queryClient
      .fetchQuery({
        queryKey: cafeTableKeys.board(),
        queryFn: () => cafeTablesApi.board(),
        staleTime: 0,
      })
      .catch(() => undefined);
    notify.success(paidMessage(table.name, amount, tender, staysTaken(board, purchaseId)));
    onPaid?.();
    if (!printBill) return onClose();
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
        tableCheckoutHref({ tableId: table.id, tableName: table.name, multiple }, purchaseId),
        { state: { purchaseId } },
      );
    } catch (failure) {
      setError(messageOf(failure, 'Could not open the payment page. Try again.'));
      busy.current = false;
      setSaving(null);
    }
  };

  const payRef = useRef(pay);
  useEffect(() => {
    payRef.current = pay;
  });
  useEffect(() => {
    if (phase !== 'pay') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const tender = KEY_TENDER[event.key];
      if (!tender) return;
      event.preventDefault();
      void payRef.current(tender);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  // Focus starts on Cash once there is something to pay (B9).
  useEffect(() => {
    if (canPay && phase === 'pay') {
      document.getElementById(CASH_BUTTON_ID)?.focus();
    }
  }, [canPay, phase]);

  // Paid and printing: nothing left to show unless the print fails.
  if (phase === 'printing') return null;

  if (phase === 'notPrinted') {
    return (
      <Modal open onClose={onClose} size="sm">
        <Modal.Header title={title} onClose={onClose} />
        <Modal.Body>
          <Alert variant="warning">Paid. Bill not printed</Alert>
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

  return (
    <Modal open onClose={close} size="sm">
      <Modal.Header title={title} onClose={close} />
      <Modal.Body>
        <Stack gap="md">
          {bill.isPending ? <CenteredLoader /> : null}
          {bill.isError ? <Alert variant="danger">{bill.error.message}</Alert> : null}
          {data ? (
            <>
              {lines.length ? (
                <Box
                  as="ul"
                  aria-label="Items"
                  className={`${productChrome.cafeOrderLines} ${productChrome.cafePayLines}`}
                >
                  {lines.map((line) => (
                    <Inline as="li" key={line.key} gap="sm" justify="between" align="start">
                      <Stack gap="none">
                        <Text>
                          {line.name} × {line.quantity}
                        </Text>
                        {line.detail ? (
                          <Text variant="caption" color="secondary">
                            {line.detail}
                          </Text>
                        ) : null}
                      </Stack>
                      <Text className={productChrome.nowrap}>{payAmountText(line.amount)}</Text>
                    </Inline>
                  ))}
                </Box>
              ) : null}
              <Box className={productChrome.cafeOrderTotals}>
                <Text weight="semibold">Total</Text>
                <Text weight="bold" className={productChrome.cafePayTotal}>
                  {payAmountText(amount)}
                </Text>
              </Box>
              {!open ? <Alert variant="info">This bill is already closed.</Alert> : null}
              {open && amount <= 0 ? (
                <Alert variant="info">
                  Nothing left to collect. Use More options to close this bill.
                </Alert>
              ) : null}
              {canPay && unsent > 0 ? (
                <Alert variant="warning">
                  {unsent === 1
                    ? '1 item is not sent to the kitchen yet.'
                    : `${unsent} items are not sent to the kitchen yet.`}
                </Alert>
              ) : null}
              {error ? <Alert variant="danger">{error}</Alert> : null}
              <Box className={productChrome.cafePayTenders}>
                {(['CASH', 'ONLINE'] as const).map((tender, index) => (
                  <Button
                    key={tender}
                    id={tender === 'CASH' ? CASH_BUTTON_ID : undefined}
                    className={productChrome.cafePayTender}
                    aria-keyshortcuts={String(index + 1)}
                    loading={saving === tender}
                    disabled={!canPay || saving !== null}
                    leftIcon={<Icon icon={TENDER_ICON[tender]} aria-hidden />}
                    onClick={() => void pay(tender)}
                  >
                    <Stack gap="none" align="start">
                      <Text as="span" weight="bold" className={productChrome.cafePayTenderName}>
                        {TENDER_LABEL[tender]}
                      </Text>
                      {TENDER_CAPTION[tender] ? (
                        <Text as="span" variant="caption">
                          {TENDER_CAPTION[tender]}
                        </Text>
                      ) : null}
                    </Stack>
                  </Button>
                ))}
              </Box>
              <Text variant="caption" color="secondary" className={productChrome.cafePayKeys}>
                Keys: 1 Cash · 2 Online · Esc close
              </Text>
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
            </>
          ) : null}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant="ghost"
          loading={saving === 'more'}
          disabled={!data || !open || saving !== null}
          onClick={() => void moreOptions()}
        >
          More options
        </Button>
        <Button variant="outline" disabled={saving !== null} onClick={onClose}>
          Cancel
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
