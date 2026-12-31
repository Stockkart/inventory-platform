import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePageGuide } from '@inventory-platform/routing';
import {
  PLAN_PAYMENT_GUIDE_ID,
  PLAN_PAYMENT_GUIDE_STEPS,
  PLAN_PAYMENT_MARKS,
} from '../lib/pageGuides';
import { useNavigate, useSearchParams } from 'react-router';
import { isHrShop } from '@inventory-platform/contracts';
import {
  Alert,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  PageHeader,
  Stack,
  Text,
  VisuallyHidden,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import type { CreatePlanCheckoutRequest } from '@inventory-platform/plan/types';
import {
  PLAN_STATUS_PATH,
  buildAddOnOnlyRequest,
  buildQuoteRequest,
  checkoutFingerprint,
  formatTermEnd,
  leavesForResult,
  maxQuantityFor,
  newIdempotencyKey,
  offeredOnly,
  orderStage,
  paidFromWallet,
  paymentResultPath,
  payCaption,
  payDisabled,
  pricedPayLabel,
  quoteFailureMessage,
  readAddOnOnlyIntent,
  readStaffNotCovered,
  readVoucherRejection,
  resolveAddOnOnlyIntent,
  eligibleAddOns,
  topUpAddOns,
  verifyThenResultPath,
  vouchersAfterRejection,
  type AddOnSelection,
  type OrderState,
} from '../checkout';
import { PaymentDismissedError, getPaymentCheckout } from '../payment/index.js';
import { AddOnPicker } from '../ui/AddOnPicker';
import { formatRupees, planListPriceLabel } from '../ui/planPricing';
import { PastPurchases } from '../ui/PastPurchases';
import { QuoteSummary } from '../ui/QuoteSummary';
import { TermsAgreement } from '../ui/TermsAgreement';
import { VoucherField } from '../ui/VoucherField';
import { useAuthStore, useIsHrShop } from '@inventory-platform/session';
import {
  useAddOnOptionsQuery,
  useAddOnsQuery,
  useCancelPlanOrderMutation,
  useCreatePlanCheckoutMutation,
  usePlanQuery,
  usePlanQuoteQuery,
  usePlanTransactionsQuery,
  useShopPlansQuery,
  useShopPlanStatusQuery,
  useVerifyPlanPaymentMutation,
} from '../queries/hooks';
import { planKeys } from '../queries/keys';

export function PlanPaymentPage() {
  const { user } = useAuthStore();
  const hrShop = useIsHrShop();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const planIdFromUrl = searchParams.get('planId');
  /** `?addOn=CODE&qty=N` with no planId: buy add-ons on their own for the current paid plan. */
  const addOnIntent = useMemo(() => readAddOnOnlyIntent(searchParams), [searchParams]);
  const addOnOnly = addOnIntent != null;
  const intentCode = addOnIntent?.code ?? null;
  const intentQuantity = addOnIntent?.quantity ?? 0;
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const { data: plans = [], isLoading: plansLoading } = useShopPlansQuery();
  const { data: planFromLink } = usePlanQuery(
    // Only a plan the shop's list turned out not to have costs its own request.
    !plansLoading && planIdFromUrl && !plans.some((p) => p.id === planIdFromUrl)
      ? planIdFromUrl
      : null,
  );
  const {
    data: transactions = [],
    isLoading: transactionsLoading,
    isError: transactionsError,
    isFetching: transactionsFetching,
    refetch: refetchTransactions,
  } = usePlanTransactionsQuery();

  const selectedPlan = useMemo(
    () =>
      plans.find((p) => p.id === planIdFromUrl) ??
      // A link can name a plan of another business type; the API refuses that sale.
      (planFromLink && isHrShop(planFromLink.verticalId) === hrShop ? planFromLink : null),
    [plans, planIdFromUrl, planFromLink, hrShop],
  );
  const selectedListPrice = selectedPlan ? planListPriceLabel(selectedPlan) : null;
  /** Legacy plans have no catalogue code: no add-ons, vouchers or quote, just the plan price. */
  const planCode = selectedPlan?.code ?? null;
  /** Server-quoted cart: a catalogue plan, or add-ons on their own. Legacy plans skip the quote. */
  const priced = planCode != null || addOnOnly;
  const planStatusQuery = useShopPlanStatusQuery({ enabled: addOnOnly });
  const planStatus = planStatusQuery.data;

  const [addOnSelection, setAddOnSelection] = useState<AddOnSelection>({});
  const [voucherCodes, setVoucherCodes] = useState<string[]>([]);
  const [voucherError, setVoucherError] = useState<string | null>(null);

  /** The add-on link already put in the cart, so a catalogue refetch never overwrites the shopper's edits. */
  const seededIntent = useRef<string | null>(null);

  useEffect(() => {
    seededIntent.current = null;
    setAddOnSelection({});
    setVoucherCodes([]);
    setVoucherError(null);
  }, [selectedPlan?.id, intentCode, intentQuantity]);

  // A plan cart asks for add-ons with that plan's code; a top-up asks for the shop's options.
  const planAddOnsQuery = useAddOnsQuery(planCode, { enabled: planCode != null && !addOnOnly });
  const addOnOptionsQuery = useAddOnOptionsQuery({ enabled: addOnOnly });
  const addOnsQuery = addOnOnly ? addOnOptionsQuery : planAddOnsQuery;
  const addOnCatalogue = addOnsQuery.data;
  const addOns = useMemo(() => {
    const catalogue = addOnCatalogue ?? [];
    if (addOnOnly) return planStatus ? topUpAddOns(catalogue, planStatus, hrShop) : [];
    return selectedPlan ? eligibleAddOns(catalogue, planCode, hrShop) : [];
  }, [addOnOnly, addOnCatalogue, planStatus, selectedPlan, planCode, hrShop]);

  /** An add-on link is checked against the plan and catalogue before it reaches the cart. */
  const intentState = useMemo(
    () =>
      addOnIntent ? resolveAddOnOnlyIntent(addOnIntent, addOnCatalogue, planStatus, hrShop) : null,
    [addOnIntent, addOnCatalogue, planStatus, hrShop],
  );
  /** Still waiting on a request that failed; an ineligible plan never needs the catalogue. */
  const addOnOnlyLoadFailed =
    intentState?.kind === 'loading' && (planStatusQuery.isError || addOnsQuery.isError);

  useEffect(() => {
    if (intentState?.kind !== 'ready') return;
    const seed = JSON.stringify(intentState.selection);
    if (seededIntent.current === seed) return;
    seededIntent.current = seed;
    setAddOnSelection(intentState.selection);
  }, [intentState]);

  const quoteRequest = useMemo(() => {
    const selection = offeredOnly(addOnSelection, addOns);
    if (addOnOnly) {
      return buildAddOnOnlyRequest(selection, voucherCodes);
    }
    return planCode ? buildQuoteRequest(planCode, selection, voucherCodes) : null;
  }, [addOnOnly, planCode, addOnSelection, addOns, voucherCodes]);
  const quoteQuery = usePlanQuoteQuery(quoteRequest, { retry: false });
  const quote = quoteQuery.isError || !quoteRequest ? undefined : quoteQuery.data;

  const dropRejectedVoucher = useCallback((err: unknown): boolean => {
    const rejection = readVoucherRejection(err);
    if (!rejection) return false;
    setVoucherCodes((codes) => {
      const next = vouchersAfterRejection(codes, rejection);
      return next.length === codes.length ? codes : next;
    });
    setVoucherError(rejection.message);
    return true;
  }, []);

  useEffect(() => {
    if (quoteQuery.error) dropRejectedVoucher(quoteQuery.error);
  }, [quoteQuery.error, dropRejectedVoucher]);

  const quoteFailure = quoteFailureMessage(quoteQuery.error, voucherCodes);
  const extraStaffNeeded = readStaffNotCovered(quoteQuery.error);
  const staffAddOn = addOns.find((addOn) => addOn.grantType === 'STAFF');
  const canAddStaff =
    extraStaffNeeded != null &&
    staffAddOn != null &&
    extraStaffNeeded <= maxQuantityFor(staffAddOn);

  const changeAddOn = (code: string, quantity: number) => {
    setVoucherError(null);
    setAddOnSelection((current) => ({ ...current, [code]: quantity }));
  };

  /** One key per cart and quoted total, reused across retries so a retry replays the open order. */
  const idempotency = useRef<{ cart: string; key: string } | null>(null);

  /**
   * The unpaid order the last checkout opened. While it is open its idempotency key is reused, so a
   * retry replays it instead of opening a second order at a different price; it is cancelled when
   * the shopper closes the payment window, which releases its wallet and voucher holds.
   */
  const openOrder = useRef<{ orderId: string; key: string } | null>(null);

  const createCheckoutMutation = useCreatePlanCheckoutMutation();
  const verifyPaymentMutation = useVerifyPlanPaymentMutation();
  const cancelOrderMutation = useCancelPlanOrderMutation();

  /** Hand a paid order (or one being applied) to the result page, which reads it from the API. */
  const showResult = (orderId: string) => {
    idempotency.current = null;
    openOrder.current = null;
    navigate(paymentResultPath(orderId), { replace: true });
  };

  /**
   * Act on the order phase the API reports after checkout or cancel. A paid order goes to the
   * result page; a closed one stays here with an error. True when handled.
   */
  const settle = (state: OrderState & { orderId: string }): boolean => {
    if (leavesForResult(state)) {
      showResult(state.orderId);
      return true;
    }
    if (orderStage(state) === 'closed') {
      // This order can no longer be paid; the next attempt opens a new one.
      idempotency.current = null;
      openOrder.current = null;
      setError('This order was closed. Check the total and pay again.');
      return true;
    }
    return false;
  };

  /**
   * The shopper left an unpaid order: cancel it so its holds come back now, not at expiry. If the
   * API says it was paid after all, show that. If the cancel fails, keep the order (and its key)
   * so the next attempt replays it rather than opening another.
   */
  const abandon = async (orderId: string) => {
    try {
      const cancelled = await cancelOrderMutation.mutateAsync(orderId);
      if (orderStage(cancelled) === 'closed') {
        openOrder.current = null;
        idempotency.current = null;
        return;
      }
      settle(cancelled);
    } catch {
      // Still open on the server; the next Pay replays it with the same key.
    }
  };

  const handlePay = async () => {
    if (!user?.shopId || !termsAccepted) return;
    let request: CreatePlanCheckoutRequest;
    if (quoteRequest) {
      request = quoteRequest;
    } else if (selectedPlan && !addOnOnly) {
      request = { planId: selectedPlan.id, durationMonths: 12 };
    } else {
      return;
    }
    setPaying(true);
    setError(null);
    const cart = checkoutFingerprint(request, quote);
    // An order from the last attempt is still open: replay it with its key.
    const replaying = openOrder.current != null;
    if (openOrder.current) {
      idempotency.current = { cart, key: openOrder.current.key };
    } else if (idempotency.current?.cart !== cart) {
      idempotency.current = { cart, key: newIdempotencyKey() };
    }
    let orderId: string | null = null;
    try {
      const checkout = await createCheckoutMutation.mutateAsync({
        request: { ...request, acceptedTerms: true },
        idempotencyKey: idempotency.current.key,
      });

      // A replayed key returns the order as it is now: never reopen Razorpay on a paid order.
      if (settle(checkout)) return;
      orderId = checkout.orderId;
      openOrder.current = { orderId: checkout.orderId, key: idempotency.current.key };

      if (paidFromWallet(checkout)) {
        showResult(checkout.orderId);
        return;
      }

      // The server's total is what Razorpay charges. If it is not what the shopper was shown,
      // show the new price instead of charging it.
      // A replayed order keeps the price it was opened at, which is what the shopper saw then.
      if (!replaying && quote && checkout.amount !== quote.grandTotal) {
        await abandon(checkout.orderId);
        idempotency.current = null;
        void queryClient.invalidateQueries({ queryKey: planKeys.quotes() });
        setError(
          `The total changed to ${formatRupees(
            checkout.amount,
          )}. Check the new total and pay again.`,
        );
        return;
      }

      const paymentCheckout = getPaymentCheckout(checkout.provider);
      const result = await paymentCheckout.openCheckout(checkout, {
        customerEmail: user.email ?? undefined,
      });
      // Razorpay took the money: whatever verify answers, the result page shows the order (and
      // offers "Confirm payment" when verify did not get through).
      const resultPath = await verifyThenResultPath(
        {
          orderId: checkout.orderId,
          razorpayPaymentId: result.razorpay_payment_id,
          razorpayOrderId: result.razorpay_order_id,
          razorpaySignature: result.razorpay_signature,
        },
        verifyPaymentMutation.mutateAsync,
      );
      idempotency.current = null;
      openOrder.current = null;
      navigate(resultPath, { replace: true });
    } catch (err) {
      if (err instanceof PaymentDismissedError) {
        // Closed the payment window: cancel the order so its wallet credit and vouchers come back.
        if (orderId) await abandon(orderId);
        if (err.lastFailure) setError(err.lastFailure);
        return;
      }
      // A failed order can still hold wallet credit: show the balance and price as they are now.
      void queryClient.invalidateQueries({ queryKey: planKeys.wallet() });
      void queryClient.invalidateQueries({ queryKey: planKeys.quotes() });
      if (dropRejectedVoucher(err)) return;
      // The refetched quote is refused the same way and offers the extra staff.
      if (readStaffNotCovered(err) != null) return;
      setError(err instanceof Error ? err.message : 'Failed to process payment');
    } finally {
      setPaying(false);
    }
  };

  const termEnd = formatTermEnd(quote?.termEndsAt);

  const cartOptions = (
    <>
      <AddOnPicker
        addOns={addOns}
        selection={addOnSelection}
        onChange={changeAddOn}
        disabled={paying}
      />
      <VoucherField
        applied={voucherCodes}
        onApply={(code) => {
          setVoucherError(null);
          setVoucherCodes((codes) => [...codes, code]);
        }}
        onRemove={(code) => {
          setVoucherError(null);
          setVoucherCodes((codes) => codes.filter((c) => c !== code));
        }}
        quoteError={voucherError}
        quote={quote}
        disabled={paying}
      />
    </>
  );

  const cartSummary = (
    <>
      <QuoteSummary quote={quote} loading={quoteQuery.isFetching} />
      {addOnOnly && termEnd ? (
        <Text variant="caption" color="secondary">
          Valid until {termEnd}
        </Text>
      ) : null}
      {quoteFailure ? (
        <Stack gap="sm" align="start">
          <Alert variant="danger">{quoteFailure}</Alert>
          {canAddStaff ? (
            <Button
              type="button"
              variant="solid"
              size="sm"
              disabled={paying}
              onClick={() => changeAddOn(staffAddOn.code, extraStaffNeeded)}
            >
              Add {extraStaffNeeded} extra staff
            </Button>
          ) : (
            <Button
              type="button"
              variant="solid"
              size="sm"
              loading={quoteQuery.isFetching}
              onClick={() => void quoteQuery.refetch()}
            >
              Try again
            </Button>
          )}
        </Stack>
      ) : null}
    </>
  );

  let payLabel: string;
  if (priced || paying) {
    payLabel = pricedPayLabel({
      paying,
      hasCart: quoteRequest != null,
      quote,
      quoteFailed: quoteFailure != null,
    });
  } else if (selectedPlan) {
    payLabel = `Pay ${formatRupees(selectedPlan.arcPrice ?? 0)}${
      selectedPlan.planName === 'Extra User Plan' ? ' per user/year' : '/year'
    }`;
  } else {
    payLabel = 'Pay';
  }

  const payAction = (
    <Stack gap="sm">
      <TermsAgreement checked={termsAccepted} onChange={setTermsAccepted} disabled={paying} />
      <Button
        type="button"
        variant="solid"
        onClick={() => void handlePay()}
        data-guide={PLAN_PAYMENT_MARKS.pay}
        disabled={payDisabled({
          paying,
          priced,
          hasRequest: quoteRequest != null,
          hasQuote: quote != null,
          quoteFetching: quoteQuery.isFetching,
          termsAccepted,
        })}
        loading={paying}
        fullWidth
      >
        {payLabel}
      </Button>
      <Text variant="caption" color="secondary" align="center">
        {payCaption(quote)}
      </Text>
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </Stack>
  );

  let addOnOnlyBody: ReactNode = null;
  if (addOnOnlyLoadFailed) {
    addOnOnlyBody = (
      <Stack gap="sm" align="start">
        <Alert variant="danger">Could not load your plan or the add-ons.</Alert>
        <Button
          type="button"
          variant="solid"
          size="sm"
          loading={planStatusQuery.isFetching || addOnsQuery.isFetching}
          onClick={() => {
            void planStatusQuery.refetch();
            void addOnsQuery.refetch();
          }}
        >
          Try again
        </Button>
      </Stack>
    );
  } else if (intentState?.kind === 'planNotEligible') {
    addOnOnlyBody = (
      <Stack gap="sm" align="start">
        <Text color="secondary">
          Add-ons can be bought on their own only on an active paid plan. Choose a plan on My Plan
          and add what you need there.
        </Text>
        <Button type="button" variant="solid" onClick={() => navigate(PLAN_STATUS_PATH)}>
          Back to My Plan
        </Button>
      </Stack>
    );
  } else if (intentState?.kind === 'loading') {
    addOnOnlyBody = <CenteredLoader label="Loading add-ons..." />;
  } else if (intentState) {
    addOnOnlyBody = (
      <>
        {intentState.kind === 'unavailable' ? (
          <Alert variant="warning">This add-on isn&apos;t available for your plan.</Alert>
        ) : null}
        {cartOptions}
      </>
    );
  }
  /** An add-on order is ready to price and pay: its summary and Pay sit beside the options. */
  const addOnOnlyReady =
    addOnOnly &&
    !addOnOnlyLoadFailed &&
    intentState != null &&
    intentState.kind !== 'planNotEligible' &&
    intentState.kind !== 'loading';

  usePageGuide({
    id: PLAN_PAYMENT_GUIDE_ID,
    steps: PLAN_PAYMENT_GUIDE_STEPS,
    ready: !transactionsLoading,
  });

  if (transactionsLoading && transactions.length === 0) {
    return (
      <Stack gap="md" width="full" maxWidth="xl" mx="auto">
        <CenteredLoader label="Loading..." />
      </Stack>
    );
  }

  const checkoutAside = (
    <Box
      as="aside"
      className={surfaceChrome.planCheckoutAside}
      aria-label="Order summary"
      data-guide={PLAN_PAYMENT_MARKS.summary}
    >
      {priced ? cartSummary : null}
      {payAction}
    </Box>
  );

  return (
    <Stack gap="md" width="full" maxWidth="xl" mx="auto">
      <PageHeader description="Review your plan and pay with Razorpay (UPI, card, net banking, and more)" />

      <Stack gap="md">
        {selectedPlan ? (
          <Box className={surfaceChrome.planCheckout}>
            <Box className={surfaceChrome.planCheckoutMain}>
              <Box className={surfaceChrome.planStatusSummary} data-guide={PLAN_PAYMENT_MARKS.plan}>
                <Box className={surfaceChrome.planStatusSummaryMain}>
                  <Text className={surfaceChrome.planStatusEyebrow}>Selected plan</Text>
                  <Text as="h2" className={surfaceChrome.planStatusName}>
                    {selectedPlan.planName}
                  </Text>
                  {selectedPlan.bestFor ? (
                    <Text className={surfaceChrome.planStatusMeta}>{selectedPlan.bestFor}</Text>
                  ) : null}
                  {selectedPlan.planName !== 'Extra User Plan' &&
                  selectedPlan.price != null &&
                  selectedPlan.price > 0 ? (
                    <Text className={surfaceChrome.planStatusMeta}>
                      One-time {formatRupees(selectedPlan.price ?? 0)} if taking support
                    </Text>
                  ) : null}
                </Box>
                <Box className={surfaceChrome.planStatusSide}>
                  {selectedListPrice ? (
                    <Text as="s" className={surfaceChrome.planCheckoutListPrice}>
                      <VisuallyHidden>Was </VisuallyHidden>
                      {selectedListPrice}
                    </Text>
                  ) : null}
                  <Text className={surfaceChrome.planCheckoutPrice}>
                    {formatRupees(selectedPlan.arcPrice ?? 0)}
                  </Text>
                  <Text className={surfaceChrome.planStatusSideLabel}>
                    {selectedPlan.planName === 'Extra User Plan' ? 'per user / year' : 'per year'}
                  </Text>
                </Box>
              </Box>
              {planCode ? (
                <Box
                  className={surfaceChrome.planCheckoutPanel}
                  data-guide={PLAN_PAYMENT_MARKS.extras}
                >
                  {cartOptions}
                </Box>
              ) : null}
            </Box>
            {checkoutAside}
          </Box>
        ) : null}

        {addOnOnly ? (
          <Box className={surfaceChrome.planCheckout}>
            <Box className={surfaceChrome.planCheckoutMain}>
              <Box className={surfaceChrome.planCheckoutPanel}>
                <Stack gap="xs">
                  <Text as="h2" className={surfaceChrome.planSectionTitle}>
                    Buy add-ons
                  </Text>
                  <Text color="secondary">
                    {planStatus?.plan
                      ? `Added to your current ${planStatus.plan.planName} plan.`
                      : 'Added to your current plan.'}
                  </Text>
                </Stack>
                {addOnOnlyBody}
              </Box>
            </Box>
            {addOnOnlyReady ? checkoutAside : null}
          </Box>
        ) : null}

        {!selectedPlan && !addOnOnly ? (
          <Card>
            <CardBody>
              <Stack gap="md" align="center" padding="lg">
                <Text align="center" color="secondary">
                  Select a plan from the Plan page to proceed with payment.
                </Text>
                <Button
                  type="button"
                  variant="solid"
                  onClick={() => navigate('/dashboard/plan-status')}
                >
                  Go to Plan
                </Button>
              </Stack>
            </CardBody>
          </Card>
        ) : null}

        <Card data-guide={PLAN_PAYMENT_MARKS.past}>
          <CardBody>
            <Stack gap="md">
              <Text variant="heading3" weight="semibold">
                Past purchases
              </Text>
              {transactionsError && transactions.length === 0 ? (
                <Stack gap="sm" align="start">
                  <Alert variant="danger">Could not load your past purchases.</Alert>
                  <Button
                    type="button"
                    variant="solid"
                    size="sm"
                    loading={transactionsFetching}
                    onClick={() => void refetchTransactions()}
                  >
                    Try again
                  </Button>
                </Stack>
              ) : (
                <PastPurchases transactions={transactions} />
              )}
            </Stack>
          </CardBody>
        </Card>
      </Stack>
    </Stack>
  );
}
