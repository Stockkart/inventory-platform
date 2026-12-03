import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  Stack,
  Text,
  type AlertVariant,
} from '@inventory-platform/ui-kit';
import { isApiError } from '@inventory-platform/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { usePlanStatusStore } from '@inventory-platform/session';
import type {
  OrderResult,
  PlanOrderResultResponse,
  VerifyPlanPaymentRequest,
} from '@inventory-platform/plan/types';
import {
  PLAN_STATUS_PATH,
  RESULT_POLL_CAP_MS,
  clearPendingVerify,
  isFinalVerifyRejection,
  readPendingVerify,
  retryPath,
  useRedirectCountdown,
} from '../checkout';
import { usePlanOrderResultQuery, useVerifyPlanPaymentMutation } from '../queries/hooks';
import { isPlanDataExceptQuote } from '../queries/keys';
import { formatPlanDate } from '../ui/planDate';
import { formatRupees } from '../ui/planPricing';

const REDIRECT_SECONDS = 15;

const HEADING: Record<OrderResult, string> = {
  SUCCESS: 'Payment successful',
  PENDING: 'Payment pending',
  PROCESSING: 'Payment received',
  FAILED: 'Payment failed',
  EXPIRED: 'Order expired',
  REFUNDED: 'Payment refunded',
};

const VARIANT: Record<OrderResult, AlertVariant> = {
  SUCCESS: 'success',
  PENDING: 'info',
  PROCESSING: 'info',
  FAILED: 'danger',
  EXPIRED: 'warning',
  REFUNDED: 'info',
};

/**
 * Results where the API already has the payment (or has refunded it): a saved verify payload adds
 * nothing, so it is dropped and the API's own message shows. PROCESSING = paid, plan being applied.
 */
const SETTLED: ReadonlySet<OrderResult> = new Set(['SUCCESS', 'PROCESSING', 'REFUNDED']);

const UNCONFIRMED_MESSAGE =
  'We could not confirm your payment yet. Confirm it to finish; you will not be charged again.';
const STILL_PROCESSING_MESSAGE =
  "Payment is still processing. We'll update your plan once it is confirmed.";

/**
 * The page a shop lands on after paying for a plan or add-ons: the result, the transaction id and
 * what was bought, all as the API decides (GET /plans/orders/{orderId}). It asks again while the
 * API says the order can still change, offers "Confirm payment" when a Razorpay payment's
 * verification never reached the API (saved by the payment page), and goes to My Plan after
 * 15 seconds on success or a refund.
 */
export function PlanPaymentResultPage() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchPlanStatus = usePlanStatusStore((s) => s.fetchPlanStatus);

  const [pollStartedAt, setPollStartedAt] = useState(() => Date.now());
  const [pollCapped, setPollCapped] = useState(false);
  const query = usePlanOrderResultQuery(orderId, pollStartedAt);
  const order = query.data;

  const [savedVerify, setSavedVerify] = useState<VerifyPlanPaymentRequest | null>(() =>
    orderId ? readPendingVerify(orderId) : null,
  );
  const verifyMutation = useVerifyPlanPaymentMutation();
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Stop showing "checking" once the poll window ends; the query stops refetching on its own.
  useEffect(() => {
    if (!order?.polling) return undefined;
    const left = RESULT_POLL_CAP_MS - (Date.now() - pollStartedAt);
    if (left <= 0) {
      setPollCapped(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setPollCapped(true), left);
    return () => window.clearTimeout(timer);
  }, [order?.polling, pollStartedAt]);

  // A settled order needs no confirmation.
  useEffect(() => {
    if (orderId && order && SETTLED.has(order.result)) {
      clearPendingVerify(orderId);
      setSavedVerify(null);
    }
  }, [orderId, order]);

  // On success (first load or after polling), wait for plan status and every plan query except
  // cart quotes (entitlements for the nav, wallet, add-ons, usage, transactions), then start the
  // countdown. Wallet-paid and replayed orders reach here without verify, which refreshes the
  // Razorpay path on its own. Runs once per order.
  const refreshedFor = useRef<string | null>(null);
  const [refreshed, setRefreshed] = useState(false);
  useEffect(() => {
    if (order?.result !== 'SUCCESS' || refreshedFor.current === order.orderId) return;
    refreshedFor.current = order.orderId;
    void (async () => {
      try {
        await Promise.all([
          fetchPlanStatus({ force: true }),
          queryClient.invalidateQueries({ predicate: isPlanDataExceptQuote }),
        ]);
      } finally {
        setRefreshed(true);
      }
    })();
  }, [order, fetchPlanStatus, queryClient]);

  const goToPlan = () => navigate(PLAN_STATUS_PATH, { replace: true });
  const countdownActive =
    order != null && ((order.result === 'SUCCESS' && refreshed) || order.result === 'REFUNDED');
  const secondsLeft = useRedirectCountdown(REDIRECT_SECONDS, countdownActive, goToPlan);

  const checkAgain = () => {
    setPollCapped(false);
    setPollStartedAt(Date.now());
    void query.refetch();
  };

  const confirmPayment = async () => {
    if (!savedVerify || !orderId) return;
    setConfirmError(null);
    try {
      await verifyMutation.mutateAsync(savedVerify);
      // The API has the payment now; what is left (applying the plan) the order itself reports.
      clearPendingVerify(orderId);
      setSavedVerify(null);
    } catch (err) {
      if (isFinalVerifyRejection(err)) {
        clearPendingVerify(orderId);
        setSavedVerify(null);
      } else {
        setConfirmError(
          `We could not confirm it yet (${
            err instanceof Error ? err.message : 'no answer'
          }). Try again; you will not be charged again.`,
        );
      }
    }
    checkAgain();
  };

  const notFound = !orderId || (isApiError(query.error) && query.error.status === 404);
  if (notFound) {
    return (
      <ResultShell>
        <Text as="h2" variant="heading3">
          Order not found
        </Text>
        <Text color="secondary">We could not find this order for your shop.</Text>
        <Stack direction="row" gap="sm">
          <Button type="button" variant="solid" onClick={goToPlan}>
            Go to My Plan
          </Button>
        </Stack>
      </ResultShell>
    );
  }

  // A failed refresh of an order already on screen keeps showing it (and its Confirm payment).
  if (query.isError && !order) {
    return (
      <ResultShell>
        <Alert variant="danger">Could not load this order.</Alert>
        <Stack direction="row" gap="sm">
          <Button type="button" variant="solid" onClick={checkAgain}>
            Check again
          </Button>
          <Button type="button" variant="outline" onClick={goToPlan}>
            Skip
          </Button>
        </Stack>
      </ResultShell>
    );
  }

  if (!order) {
    return (
      <ResultShell>
        <CenteredLoader label="Loading your order..." />
      </ResultShell>
    );
  }

  // A Razorpay payment the API never confirmed: whatever the order says now, offer to confirm it.
  const unconfirmed = savedVerify != null && !SETTLED.has(order.result);
  const heading = unconfirmed ? HEADING.PROCESSING : HEADING[order.result];
  const variant = unconfirmed ? 'info' : VARIANT[order.result];
  const message = unconfirmed ? UNCONFIRMED_MESSAGE : order.message;
  const canRetry = !unconfirmed && (order.result === 'FAILED' || order.result === 'EXPIRED');
  const stillChecking = !unconfirmed && order.polling && !pollCapped;
  const showStillProcessing = !unconfirmed && order.polling && pollCapped;

  let actions: ReactNode;
  if (unconfirmed) {
    actions = (
      <>
        <Button
          type="button"
          variant="solid"
          onClick={() => void confirmPayment()}
          loading={verifyMutation.isPending}
          disabled={verifyMutation.isPending}
        >
          Confirm payment
        </Button>
        <Button type="button" variant="outline" onClick={goToPlan}>
          Skip
        </Button>
      </>
    );
  } else if (canRetry) {
    actions = (
      <>
        <Button
          type="button"
          variant="solid"
          onClick={() => navigate(retryPath(order.retryPlanId))}
        >
          Try again
        </Button>
        <Button type="button" variant="outline" onClick={goToPlan}>
          Skip
        </Button>
      </>
    );
  } else if (showStillProcessing) {
    actions = (
      <>
        <Button type="button" variant="solid" onClick={checkAgain} loading={query.isFetching}>
          Check again
        </Button>
        <Button type="button" variant="outline" onClick={goToPlan}>
          Skip
        </Button>
      </>
    );
  } else {
    actions = (
      <Button type="button" variant={countdownActive ? 'outline' : 'solid'} onClick={goToPlan}>
        Skip
      </Button>
    );
  }

  return (
    <ResultShell>
      <Alert variant={variant} role="status">
        <Stack gap="xs">
          <Text as="h2" variant="heading3">
            {heading}
          </Text>
          <Text>{message}</Text>
          {showStillProcessing ? <Text>{STILL_PROCESSING_MESSAGE}</Text> : null}
          {stillChecking ? (
            <Text variant="caption" color="secondary">
              Checking for updates…
            </Text>
          ) : null}
        </Stack>
      </Alert>

      <OrderDetails order={order} />
      <BoughtSummary order={order} />

      {confirmError ? <Alert variant="danger">{confirmError}</Alert> : null}
      <Stack gap="sm">
        {countdownActive ? (
          <Text color="secondary">Going to your plan in {secondsLeft}s…</Text>
        ) : null}
        <Stack direction="row" gap="sm">
          {actions}
        </Stack>
      </Stack>
    </ResultShell>
  );
}

interface ResultShellProps {
  children: ReactNode;
}

function ResultShell({ children }: ResultShellProps) {
  return (
    <Stack gap="md" width="full" maxWidth="md" mx="auto">
      <Card>
        <CardBody>
          <Stack gap="md">{children}</Stack>
        </CardBody>
      </Card>
    </Stack>
  );
}

interface RowProps {
  label: ReactNode;
  value: ReactNode;
}

function Row({ label, value }: RowProps) {
  return (
    <Stack direction="row" justify="between" gap="md">
      <Text color="secondary">{label}</Text>
      <Text weight="medium">{value}</Text>
    </Stack>
  );
}

interface OrderProps {
  order: PlanOrderResultResponse;
}

function OrderDetails({ order }: OrderProps) {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
    } catch {
      // Clipboard blocked: the id is on screen to copy by hand.
    }
  };
  const paidOn = formatPlanDate(order.paidAt);
  const transactionId = order.transactionId;
  let transaction: ReactNode = null;
  if (transactionId) {
    transaction = (
      <Stack direction="row" justify="between" gap="md" align="center">
        <Text color="secondary">Transaction ID</Text>
        <Stack direction="row" gap="sm" align="center">
          <Text weight="medium">{transactionId}</Text>
          <Button type="button" variant="ghost" size="sm" onClick={() => void copy(transactionId)}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </Stack>
      </Stack>
    );
  } else if (order.provider === 'wallet') {
    transaction = <Row label="Payment" value="Paid from wallet" />;
  }
  return (
    <Stack gap="xs">
      {transaction}
      <Row label="Order ID" value={order.orderId} />
      {paidOn ? <Row label="Paid on" value={paidOn} /> : null}
    </Stack>
  );
}

function credit(amount: number | null): string | null {
  return amount != null && amount > 0 ? `−${formatRupees(amount)}` : null;
}

function BoughtSummary({ order }: OrderProps) {
  const items = order.items ?? [];
  const discount = credit(order.discountTotal);
  const wallet = credit(order.walletCredit);
  const upgrade = credit(order.upgradeCredit);
  const paid =
    order.result === 'SUCCESS' || order.result === 'PROCESSING' || order.result === 'REFUNDED';
  const validTill = order.result === 'SUCCESS' ? formatPlanDate(order.validTill) : null;
  return (
    <Stack gap="xs">
      <Text as="h3" variant="label">
        What you bought
      </Text>
      {items.map((line, index) => (
        <Row
          key={`${line.type}-${line.code ?? ''}-${index}`}
          label={`${line.name} × ${line.quantity}`}
          value={line.lineTotal != null ? formatRupees(line.lineTotal) : '—'}
        />
      ))}
      {discount ? <Row label="Discount" value={discount} /> : null}
      {wallet ? <Row label="Wallet credit" value={wallet} /> : null}
      {upgrade ? <Row label="Upgrade credit" value={upgrade} /> : null}
      {order.amount != null ? (
        <Row label={paid ? 'Total paid' : 'Total'} value={formatRupees(order.amount)} />
      ) : null}
      {order.gstAmount != null && order.taxableAmount != null ? (
        <>
          <Row label="Taxable value" value={formatRupees(order.taxableAmount)} />
          <Row
            label={order.gstRatePercent != null ? `GST (${order.gstRatePercent}%)` : 'GST'}
            value={formatRupees(order.gstAmount)}
          />
        </>
      ) : null}
      {order.result === 'REFUNDED' && order.refundedAmount != null ? (
        <Row label="Refunded" value={formatRupees(order.refundedAmount)} />
      ) : null}
      {validTill ? (
        <Row label={order.addOnOnly ? 'Valid till' : 'Plan valid till'} value={validTill} />
      ) : null}
    </Stack>
  );
}
