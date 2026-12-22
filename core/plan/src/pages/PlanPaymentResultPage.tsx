import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Check } from 'lucide-react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  Icon,
  Stack,
  Text,
  cn,
  surfaceChrome,
  useSharePdf,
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
  lineAmount,
  lineLabel,
  readPendingVerify,
  summaryRows,
  retryPath,
  useRedirectCountdown,
} from '../checkout';
import { plansApi } from '../api/plans.api';
import { receiptFilename, triggerBlobDownload } from '../api/download';
import { usePlanOrderResultQuery, useVerifyPlanPaymentMutation } from '../queries/hooks';
import { isPlanDataExceptQuote } from '../queries/keys';
import { formatPlanDate } from '../ui/planDate';

const REDIRECT_SECONDS = 15;

const HEADING: Record<OrderResult, string> = {
  SUCCESS: 'Payment successful',
  PENDING: 'Payment pending',
  PROCESSING: 'Payment received',
  FAILED: 'Payment failed',
  EXPIRED: 'Order expired',
  REFUNDED: 'Payment refunded',
};

/** The colour family of the hero and its badge (a ui-kit chrome tone class). */
const TONE: Record<
  OrderResult,
  'planResultToneSuccess' | 'planResultToneInfo' | 'planResultToneWarning' | 'planResultToneDanger'
> = {
  SUCCESS: 'planResultToneSuccess',
  PENDING: 'planResultToneInfo',
  PROCESSING: 'planResultToneInfo',
  FAILED: 'planResultToneDanger',
  EXPIRED: 'planResultToneWarning',
  REFUNDED: 'planResultToneInfo',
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
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const { sharePdf, pendingShare } = useSharePdf(triggerBlobDownload);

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
  } else if (order.result === 'SUCCESS' || order.result === 'REFUNDED') {
    actions = (
      <Button type="button" variant="solid" fullWidth onClick={goToPlan}>
        Continue to My Plan
      </Button>
    );
  } else {
    actions = (
      <Button type="button" variant="outline" onClick={goToPlan}>
        Skip
      </Button>
    );
  }

  const tone = unconfirmed ? 'planResultToneInfo' : TONE[order.result];
  const canDownload = order.receiptAvailable && !unconfirmed;
  const showCheck = order.result === 'SUCCESS' && !unconfirmed;
  const items = order.items ?? [];
  const moneyIn =
    order.result === 'SUCCESS' || order.result === 'PROCESSING' || order.result === 'REFUNDED';

  const downloadReceipt = async () => {
    setReceiptError(null);
    try {
      const pdf = await plansApi.downloadReceipt(order.orderId);
      await sharePdf(pdf, receiptFilename(order.receiptNumber));
    } catch {
      setReceiptError('Could not download the receipt. Try again.');
    }
  };

  return (
    <Box className={surfaceChrome.planResultLayout}>
      <Box className={cn(surfaceChrome[tone], surfaceChrome.planResultHeroArea)}>
        <Stack gap="md">
          {showCheck ? (
            <Box className={surfaceChrome.planResultBadge}>
              <Icon icon={Check} size="lg" strokeWidth={3} />
            </Box>
          ) : null}
          <Stack
            gap="sm"
            align="center"
            className={cn(
              surfaceChrome.planResultHero,
              showCheck && surfaceChrome.planResultHeroWithBadge,
            )}
            role="status"
          >
            <Text as="h2" variant="heading3" className={surfaceChrome.planResultTitle}>
              {heading}
            </Text>
            {order.result === 'SUCCESS' && !unconfirmed ? (
              <Text weight="medium">Thank you for choosing StockKart</Text>
            ) : null}
            <Text color="secondary">{message}</Text>
            {showStillProcessing ? <Text>{STILL_PROCESSING_MESSAGE}</Text> : null}
            {stillChecking ? (
              <Text variant="caption" color="secondary">
                Checking for updates…
              </Text>
            ) : null}
            <OrderChips order={order} />
          </Stack>
          {canDownload ? (
            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={() => void downloadReceipt()}
            >
              Download receipt
            </Button>
          ) : null}
          {pendingShare}
          {receiptError ? <Alert variant="danger">{receiptError}</Alert> : null}
        </Stack>
      </Box>

      <Stack gap="md" className={surfaceChrome.planResultMainArea}>
        {items.length > 0 ? (
          <Stack gap="sm">
            <Text as="h3" variant="label">
              {moneyIn ? 'Items you bought' : 'Items in this order'} ({items.length})
            </Text>
            {items.map((line, index) => (
              <Box
                key={`${line.type}-${line.code ?? ''}-${index}`}
                className={surfaceChrome.planResultItem}
              >
                <Text weight="medium">{lineLabel(line)}</Text>
                <Text variant="caption" color="secondary">
                  {`${moneyIn ? 'you paid' : 'price'}: ${lineAmount(line)}`}
                </Text>
              </Box>
            ))}
          </Stack>
        ) : null}
        <Stack gap="xs">
          {summaryRows(order).map((r) => (
            <Row key={r.label} label={r.label} value={r.value} strong={r.strong} />
          ))}
        </Stack>
      </Stack>

      <Stack gap="sm" className={surfaceChrome.planResultActionsArea}>
        {confirmError ? <Alert variant="danger">{confirmError}</Alert> : null}
        {countdownActive ? (
          <Box textAlign="center">
            <Text color="secondary">Going to your plan in {secondsLeft}s…</Text>
          </Box>
        ) : null}
        <Stack direction="row" gap="sm">
          {actions}
        </Stack>
      </Stack>
    </Box>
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
  strong?: boolean;
}

function Row({ label, value, strong = false }: RowProps) {
  return (
    <Stack direction="row" justify="between" gap="md">
      <Text color={strong ? undefined : 'secondary'} weight={strong ? 'semibold' : undefined}>
        {label}
      </Text>
      <Text weight={strong ? 'semibold' : 'medium'}>{value}</Text>
    </Stack>
  );
}

interface OrderProps {
  order: PlanOrderResultResponse;
}

/** The transaction id as a chip under the heading (with Copy), plus the paid-on date. */
function OrderChips({ order }: OrderProps) {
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
  return (
    <Stack gap="xs" align="center">
      {transactionId ? (
        <>
          <Text variant="caption" color="secondary">
            Transaction ID
          </Text>
          <Box as="span" className={surfaceChrome.planResultChip}>
            <Text as="span" weight="medium">
              {transactionId}
            </Text>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void copy(transactionId)}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </Box>
        </>
      ) : null}
      {order.provider === 'wallet' ? (
        <Text variant="caption" color="secondary">
          Paid from wallet
        </Text>
      ) : null}
      {paidOn ? (
        <Text variant="caption" color="secondary">
          Paid on {paidOn}
        </Text>
      ) : null}
    </Stack>
  );
}
