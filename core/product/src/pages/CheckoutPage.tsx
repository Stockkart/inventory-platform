import { useState, useEffect, useMemo, useRef, useCallback, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { cartApi } from '../api/cart.api';
import { gstAmountRowLabel, uniqueGstRateLabel } from '../lib/gstRateLabel';
import type { CartResponse, UpdateCartStatusDto } from '@inventory-platform/product/types';
import type { PaymentMethod, PaymentSplit } from '@inventory-platform/contracts';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  EmptyState,
  EntryLayoutSwitch,
  Grid,
  Inline,
  Modal,
  PageHeader,
  Stack,
  StickyActionBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  productChrome,
  useEntryLayout,
} from '@inventory-platform/ui-kit';
import {
  CashReceivedField,
  PAYMENT_METHODS,
  PaymentMethodSplit,
  defaultPaymentSplit,
  emptyPaymentSplit,
  formatPaymentMethod,
  formatPaymentSplit,
  isCreditMethod,
  PrintInvoiceModal,
  roundMoney,
  SaleChargesFields,
  validatePaymentSplit,
} from '../ui';
import { FoodServedDialog } from '../ui/FoodServedDialog';
import { schemeLabel } from '../lib/billedLineLabels';
import { counterAmounts } from '../lib/counterAmounts';
import { CASH_RECEIVED_INVALID, parseCashReceived } from '../lib/cashReceived';
import {
  DINE_IN_PATH,
  isBillClosedError,
  readTableContext,
  tableSellHref,
  type TableContext,
} from '../lib/tableSell';
import { checkoutTitle } from '../lib/checkoutTitle';
import { useNormalSellBills } from '../queries/tableBills.queries';
import { useTableParty } from '../queries/tableFood.queries';
import { usePageGuide, useResolvedSellPath } from '@inventory-platform/routing';
import {
  useAuthStore,
  useNotify,
  useShopAccessStore,
  useShopCapabilitiesStore,
} from '@inventory-platform/session';
import { usePageShortcuts, type PageShortcut } from '@inventory-platform/shell';
import { CHECKOUT_GUIDE_ID, CHECKOUT_GUIDE_STEPS, CHECKOUT_MARKS } from '../lib/pageGuides';

export function meta() {
  return [
    { title: 'Checkout - StockKart' },
    { name: 'description', content: 'Review and complete your purchase' },
  ];
}

function InfoField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Stack gap="xs">
      <Text variant="label" color="secondary" weight="medium">
        {label}
      </Text>
      <Text weight="semibold">{value}</Text>
    </Stack>
  );
}

function SummaryRow({ label, value, total }: { label: string; value: string; total?: boolean }) {
  if (total) {
    return (
      <Inline justify="between" width="full" className={productChrome.checkoutTotalRow}>
        <Text variant="title" weight="bold">
          {label}
        </Text>
        <Text variant="title" weight="bold">
          {value}
        </Text>
      </Inline>
    );
  }

  return (
    <Inline justify="between" width="full" className={productChrome.checkoutLineRow}>
      <Text color="secondary">{label}</Text>
      <Text color="secondary">{value}</Text>
    </Inline>
  );
}

/** Shop roles that may see a bill's cost and profit on a cafe table's payment page (D2). */
const PROFIT_ROLES = new Set(['OWNER', 'ADMIN', 'MANAGER']);

export function CheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const entryCards = useEntryLayout() === 'cards';
  const [searchParams, setSearchParams] = useSearchParams();
  /** The cafe table this checkout was opened for; null on every other bill. */
  const table = useMemo(() => readTableContext(searchParams), [searchParams]);
  const { excludeTableBills } = useNormalSellBills();
  const { error: notifyError, success: notifySuccess, info: notifyInfo } = useNotify;
  const activeShopId = useAuthStore((s) => s.user?.shopId ?? null);
  // A cafe table's bill: counter staff do not see cost and profit (D2). Every other checkout
  // shows them as before; until the role is known a table's bill shows none.
  const showProfit = useShopAccessStore((s) => {
    if (!table) return true;
    const access = activeShopId ? s.byShopId[activeShopId] : undefined;
    return access?.owner === true || PROFIT_ROLES.has((access?.role ?? '').toUpperCase());
  });
  const fetchCapabilities = useShopCapabilitiesStore((s) => s.fetchCapabilities);
  const shopCapabilities = useShopCapabilitiesStore((s) =>
    activeShopId ? s.byShopId[activeShopId] : undefined,
  );
  const sellPath = useResolvedSellPath(shopCapabilities ?? null);
  const showTokenOnReceipt = shopCapabilities?.features?.tokenOnReceipt === true;

  const purchaseIdFromNav =
    (location.state as { purchaseId?: string } | null)?.purchaseId ??
    searchParams.get('purchaseId') ??
    undefined;

  useEffect(() => {
    void fetchCapabilities();
  }, [fetchCapabilities]);
  const [checkoutData, setCheckoutData] = useState<CartResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  /** The party that has just paid here, asked about its food once the success message is gone. */
  const [paidParty, setPaidParty] = useState<string | null>(null);
  const cartLoadedRef = useRef(false);
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [paymentSplit, setPaymentSplit] = useState<PaymentSplit>(() => emptyPaymentSplit());
  // What the customer handed over, typed by the cashier. Empty = exact cash.
  const [cashReceived, setCashReceived] = useState('');

  const persistCheckoutPurchaseId = useCallback(
    (purchaseId: string) => {
      if (!purchaseId) return;
      if (searchParams.get('purchaseId') === purchaseId) return;
      const next = new URLSearchParams(searchParams);
      next.set('purchaseId', purchaseId);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  /** Only the bill in the address: another one here would be another table's payment. */
  const loadTableBill = useCallback(
    async (forTable: TableContext) => {
      let problem = 'could not load the bill.';
      try {
        const cart = purchaseIdFromNav ? await cartApi.get(purchaseIdFromNav) : null;
        if (!mountedRef.current) return;
        if (cart?.status === 'PENDING' || cart?.status === 'COMPLETED') {
          setCheckoutData(cart);
          setIsLoading(false);
          return;
        }
        if (cart?.status === 'CREATED') {
          navigate(tableSellHref(forTable, cart.purchaseId), { replace: true });
          return;
        }
      } catch (err) {
        if (isBillClosedError(err)) problem = 'this bill was closed.';
        else if (err instanceof Error) problem += ` ${err.message}`;
      }
      if (!mountedRef.current) return;
      notifyError(`${forTable.tableName}: ${problem}`);
      navigate(DINE_IN_PATH, { replace: true });
    },
    [navigate, notifyError, purchaseIdFromNav],
  );

  const loadCart = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    if (table) {
      await loadTableBill(table);
      return;
    }

    try {
      let cart: CartResponse | null = null;
      if (purchaseIdFromNav) {
        try {
          cart = await cartApi.get(purchaseIdFromNav);
        } catch {
          cart = null;
        }
      }
      if (!cart || (cart.status !== 'PENDING' && cart.status !== 'COMPLETED')) {
        const fallback = await cartApi
          .get(undefined, { excludeTableBills: await excludeTableBills() })
          .catch(() => null);
        if (fallback?.status === 'PENDING' || fallback?.status === 'COMPLETED') {
          cart = fallback;
        }
      }

      if (import.meta.env.DEV) {
        console.log('Cart data:', cart, { purchaseIdFromNav });
      }

      if (cart && (cart.status === 'PENDING' || cart.status === 'COMPLETED')) {
        persistCheckoutPurchaseId(cart.purchaseId);
        setCheckoutData(cart);
        return;
      }

      navigate(sellPath);
    } catch (err) {
      console.log('Cart API returned error (no matching cart):', err);
      if (checkoutData && checkoutData.status === 'COMPLETED') {
        setIsLoading(false);
        return;
      }
      console.error('Error loading cart:', err);
      navigate(sellPath);
    } finally {
      setIsLoading(false);
    }
  }, [
    navigate,
    checkoutData,
    sellPath,
    purchaseIdFromNav,
    persistCheckoutPurchaseId,
    table,
    loadTableBill,
    excludeTableBills,
  ]);

  // Load cart data on mount
  useEffect(() => {
    if (!cartLoadedRef.current) {
      cartLoadedRef.current = true;
      loadCart();
    }
  }, [loadCart]);

  // A QR table bill is partly paid at the table: the counter collects only what the API says is due.
  const { hasPrepaid, toCollect, toReturn } = counterAmounts(checkoutData);
  const grandTotalNum = roundMoney(toCollect);
  const cashReceivedInput = parseCashReceived(cashReceived);
  const paymentValidation = validatePaymentSplit(paymentMethod, paymentSplit, grandTotalNum);
  // A bill the guest's prepayment covers has no tender to pick.
  const nothingToCollect = hasPrepaid && grandTotalNum === 0;
  const canSubmitPayment =
    nothingToCollect ||
    (paymentValidation.ok &&
      (grandTotalNum > 0 || hasPrepaid) &&
      cashReceivedInput.kind !== 'invalid');
  const isCompleted = checkoutData?.status === 'COMPLETED';
  const readParty = useTableParty(table && !isCompleted ? checkoutData?.purchaseId ?? null : null);
  const cashDueNow =
    !nothingToCollect && paymentMethod && paymentSplit.cashAmount > 0 ? paymentSplit.cashAmount : 0;
  const cashReceivedNum = cashReceivedInput.kind === 'amount' ? cashReceivedInput.amount : 0;
  // A typed amount belongs to the cash on screen: clear it when the tender, the cash or the total changes.
  useEffect(() => {
    setCashReceived('');
  }, [paymentMethod, paymentSplit.cashAmount, grandTotalNum]);

  // Keys (spec keyboard-first-counter R3): 1–6 pick the tender in the order shown, Enter (or
  // F10 / Ctrl+Enter) completes, Esc goes back to selling. Handlers are declared below; the
  // registration reads them through refs so the hook order stays stable across the early returns.
  const handlersRef = useRef({ pay: () => undefined as void, back: () => undefined as void });
  const pickTender = (index: number) => {
    const method = PAYMENT_METHODS[index];
    if (!method || isCompleted || isProcessingPayment || isUpdating) return;
    setPaymentMethod(method);
    setPaymentSplit(defaultPaymentSplit(method, grandTotalNum));
    // Split tenders need an amount: land in the first amount field.
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLInputElement>('[data-payment-split] input');
      first?.focus();
      first?.select();
    });
  };
  const checkoutShortcuts = useMemo<PageShortcut[]>(
    () => [
      ...PAYMENT_METHODS.map((method, index) => ({
        id: `checkout.tender.${method}`,
        label: index === 0 ? 'Tender (1–6)' : formatPaymentMethod(method),
        desktop: String(index + 1),
        showInStrip: index === 0,
        run: () => pickTender(index),
      })),
      {
        id: 'checkout.complete',
        label: 'Complete sale',
        desktop: 'Enter',
        run: () => handlersRef.current.pay(),
      },
      {
        id: 'checkout.complete-anywhere',
        label: 'Complete sale',
        desktop: 'F10',
        browser: 'Ctrl+Enter',
        allowInInputs: true,
        showInStrip: false,
        run: () => handlersRef.current.pay(),
      },
      {
        id: 'checkout.back',
        label: table ? 'Back to table' : 'Back to selling',
        desktop: 'Esc',
        allowInInputs: true,
        run: () => handlersRef.current.back(),
      },
    ],
    // pickTender closes over the latest state on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isCompleted, isProcessingPayment, isUpdating, grandTotalNum, table],
  );
  usePageShortcuts(checkoutShortcuts);

  // Tour (spec guided-tour): replay only, from "Help for this page". A bill is always in progress
  // here, often with the customer waiting, so it never starts by itself.
  usePageGuide({
    id: CHECKOUT_GUIDE_ID,
    steps: CHECKOUT_GUIDE_STEPS,
    ready: !isLoading && checkoutData !== null,
    canAutoStart: () => false,
  });

  // Arrival: the first tender when none is chosen yet, else the Complete button.
  useEffect(() => {
    if (isLoading || !checkoutData) return;
    const target = isCompleted
      ? document.querySelector<HTMLButtonElement>('[data-checkout-back]')
      : paymentMethod
      ? document.querySelector<HTMLButtonElement>('[data-checkout-complete]')
      : document.querySelector<HTMLButtonElement>(
          '[role="radiogroup"][aria-label="Payment method"] button',
        );
    target?.focus();
    // Only on load: later method changes manage their own focus (pickTender).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, checkoutData?.purchaseId]);

  if (isLoading) {
    return (
      <Stack gap="md" maxWidth="xl" mx="auto" padding="lg">
        <Card>
          <CardBody>
            <CenteredLoader label="Please wait while we load your cart data." />
          </CardBody>
        </Card>
      </Stack>
    );
  }

  if (!checkoutData) {
    return (
      <Stack gap="md" maxWidth="xl" mx="auto" padding="lg">
        <EmptyState
          title="No checkout data found"
          description="Please start a new transaction from the sell page."
          action={
            <Button variant="solid" onClick={() => navigate(sellPath)}>
              Go to Sell
            </Button>
          }
        />
      </Stack>
    );
  }

  const handlePayment = async () => {
    if (!checkoutData) {
      notifyError('Checkout data not available');
      return;
    }
    const method = nothingToCollect ? 'CASH' : paymentMethod;
    const split = nothingToCollect ? emptyPaymentSplit() : paymentSplit;
    if (!method) {
      notifyError('Select a payment method to continue.');
      return;
    }
    if (!nothingToCollect && !paymentValidation.ok) {
      notifyError(paymentValidation.message ?? 'Payment split is invalid');
      return;
    }
    if (cashReceivedInput.kind === 'invalid') {
      notifyError(CASH_RECEIVED_INVALID);
      return;
    }

    setIsProcessingPayment(true);
    setError(null);

    try {
      const purchaseId = checkoutData.purchaseId;
      if (!purchaseId) {
        throw new Error('Purchase ID not found in checkout data');
      }

      const statusPayload: UpdateCartStatusDto = {
        purchaseId,
        status: 'COMPLETED',
        paymentMethod: method,
        cashAmount: split.cashAmount,
        onlineAmount: split.onlineAmount,
        creditAmount: split.creditAmount,
        // Legacy field for back-compat: tells older servers how much of a
        // CREDIT bill was paid up-front. New servers should prefer the
        // explicit split above.
        ...(split.creditAmount > 0
          ? {
              creditPaidAmount: roundMoney(split.cashAmount + split.onlineAmount),
            }
          : {}),
        ...(cashDueNow > 0 && cashReceivedNum > 0 ? { cashReceived: cashReceivedNum } : {}),
      };

      // Not awaited: the question about the food must never hold up a payment.
      const party = readParty();
      const completed = await cartApi.updateStatus(statusPayload);

      setCheckoutData({
        ...checkoutData,
        ...completed,
        purchaseId: completed.purchaseId ?? checkoutData.purchaseId,
        status: 'COMPLETED',
        paymentMethod: method,
        cashAmount: split.cashAmount,
        onlineAmount: split.onlineAmount,
        creditAmount: split.creditAmount,
      });

      void party.then(setPaidParty);
      setShowSuccess(true);
      setIsProcessingPayment(false);

      setTimeout(() => {
        setShowSuccess(false);
      }, 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to process payment';
      notifyError(errorMessage);
      setIsProcessingPayment(false);
    }
  };

  const handleGoBack = async () => {
    if (!checkoutData) {
      navigate(sellPath);
      return;
    }
    if (table && isCompleted) {
      navigate(DINE_IN_PATH);
      return;
    }

    setIsUpdating(true);
    setError(null);

    try {
      const purchaseId = checkoutData.purchaseId;

      if (!purchaseId) {
        throw new Error('Purchase ID not found in checkout data');
      }

      const statusPayload: UpdateCartStatusDto = {
        purchaseId,
        status: 'CREATED',
        paymentMethod: checkoutData.paymentMethod || 'CASH',
      };

      await cartApi.updateStatus(statusPayload);

      if (!table) navigate(sellPath);
      else if (mountedRef.current) navigate(tableSellHref(table, purchaseId));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update cart status';
      notifyError(errorMessage);
      setIsUpdating(false);
    }
  };

  handlersRef.current = {
    pay: () => {
      if (isCompleted || isProcessingPayment || isUpdating) return;
      if (!canSubmitPayment) {
        notifyError(
          paymentValidation.ok && cashReceivedInput.kind === 'invalid'
            ? CASH_RECEIVED_INVALID
            : paymentValidation.message ?? 'Select a payment method to continue.',
        );
        return;
      }
      void handlePayment();
    },
    back: () => {
      if (isProcessingPayment || isUpdating) return;
      if (isCompleted) {
        navigate(table ? DINE_IN_PATH : sellPath);
        return;
      }
      void handleGoBack();
    },
  };

  const billingMode = checkoutData.billingMode === 'BASIC' ? 'BASIC' : 'REGULAR';
  const sgstPercentage = uniqueGstRateLabel(checkoutData.items, 'sgst');
  const cgstPercentage = uniqueGstRateLabel(checkoutData.items, 'cgst');

  // Get current date
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const paymentSplitLine = formatPaymentSplit({
    cashAmount: checkoutData.cashAmount ?? undefined,
    onlineAmount: checkoutData.onlineAmount ?? undefined,
    creditAmount: checkoutData.creditAmount ?? undefined,
  });

  const statusBadgeVariant = checkoutData.status === 'COMPLETED' ? 'success' : 'warning';

  const invoiceSubtitle = checkoutTitle(
    checkoutData.invoiceNo,
    showTokenOnReceipt ? checkoutData.tokenNo : null,
  );

  // Show success overlay
  if (showSuccess) {
    return (
      <Modal open onClose={() => setShowSuccess(false)} size="sm">
        <Modal.Body>
          <Stack gap="md" align="center" padding="lg">
            <Box
              display="flex"
              align="center"
              justify="center"
              className={productChrome.successCheck}
            >
              <Text weight="bold" className={productChrome.successCheckMark}>
                ✓
              </Text>
            </Box>
            <Text variant="title" weight="bold" align="center">
              Order Successful!
            </Text>
            {showTokenOnReceipt && checkoutData?.tokenNo != null ? (
              <Text
                variant="heading3"
                weight="bold"
                align="center"
                className={productChrome.tokenHighlight}
              >
                Token #{checkoutData.tokenNo}
              </Text>
            ) : null}
            <Text color="secondary" align="center">
              Your payment has been processed successfully.
            </Text>
            {checkoutData?.changeReturned != null && checkoutData.changeReturned > 0 ? (
              <Text variant="heading3" weight="bold" align="center">
                Hand back ₹{checkoutData.changeReturned.toFixed(2)}
              </Text>
            ) : null}
          </Stack>
        </Modal.Body>
      </Modal>
    );
  }

  // One button, two homes: inside the Payment card on a laptop, in the pinned bar on cards.
  const completeButton = (
    <Button
      variant="solid"
      fullWidth
      data-checkout-complete=""
      data-guide={CHECKOUT_MARKS.complete}
      onClick={handlePayment}
      disabled={isProcessingPayment || isUpdating || !canSubmitPayment}
      loading={isProcessingPayment}
      leftIcon={
        !isProcessingPayment ? (
          <Text as="span" aria-hidden>
            ✅
          </Text>
        ) : undefined
      }
    >
      {isProcessingPayment ? 'Processing…' : 'Complete sale'}
    </Button>
  );

  return (
    <Stack gap="md" maxWidth="xl" mx="auto" padding="lg">
      <PageHeader description={invoiceSubtitle} actions={<EntryLayoutSwitch />} />

      {error ? <Alert variant="danger">{error}</Alert> : null}

      <Stack gap="lg">
        <Card data-guide={CHECKOUT_MARKS.details}>
          <CardBody>
            <Stack gap="md">
              <Inline justify="between" align="start" width="full">
                <Text variant="heading3" weight="semibold">
                  Invoice Details
                </Text>
                <Inline gap="sm" align="center">
                  <Badge variant={statusBadgeVariant}>{checkoutData.status}</Badge>
                  {checkoutData.status === 'COMPLETED' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!checkoutData.purchaseId) {
                          notifyError('Invoice is not ready to print yet.');
                          return;
                        }
                        setShowPrintModal(true);
                      }}
                      aria-label="Print Invoice"
                      title="Print Invoice"
                    >
                      Print
                    </Button>
                  )}
                </Inline>
              </Inline>

              <Grid columns={2} gap="md" width="full">
                <InfoField label="Billing Mode" value={billingMode} />
                {checkoutData.customerName ? (
                  <InfoField label="Customer Name" value={checkoutData.customerName} />
                ) : null}
                {checkoutData.customerPhone ? (
                  <InfoField label="Customer Phone" value={checkoutData.customerPhone} />
                ) : null}
                <InfoField
                  label="Address"
                  value={checkoutData.customerAddress || 'Not specified'}
                />
                {checkoutData.customerGstin && checkoutData.customerGstin.trim() ? (
                  <InfoField label="Customer GSTIN" value={checkoutData.customerGstin} />
                ) : null}
                {checkoutData.customerDlNo && checkoutData.customerDlNo.trim() ? (
                  <InfoField label="Customer DL No" value={checkoutData.customerDlNo} />
                ) : null}
                {checkoutData.customerPan && checkoutData.customerPan.trim() ? (
                  <InfoField label="Customer PAN" value={checkoutData.customerPan} />
                ) : null}
                {checkoutData.cashReceived != null && checkoutData.changeReturned != null ? (
                  <InfoField
                    label="Customer Paid"
                    value={<Text weight="semibold">₹{checkoutData.cashReceived.toFixed(2)}</Text>}
                  />
                ) : null}
                {checkoutData.changeReturned != null && checkoutData.changeReturned > 0 ? (
                  <InfoField
                    label="Amount Refund"
                    value={<Text weight="semibold">₹{checkoutData.changeReturned.toFixed(2)}</Text>}
                  />
                ) : null}
                <InfoField
                  label="Payment Method"
                  value={
                    <Stack gap="xs">
                      <Text weight="semibold">
                        {formatPaymentMethod(checkoutData.paymentMethod)}
                      </Text>
                      {paymentSplitLine ? (
                        <Text variant="caption" color="secondary">
                          {paymentSplitLine}
                        </Text>
                      ) : null}
                    </Stack>
                  }
                />
                <InfoField label="Date" value={currentDate} />
              </Grid>
            </Stack>
          </CardBody>
        </Card>

        <Card data-guide={CHECKOUT_MARKS.items}>
          <CardBody>
            <Stack gap="md">
              <Text variant="heading3" weight="semibold">
                Items
              </Text>
              <Box overflow="auto" width="full">
                <Table cards="entry" className={productChrome.tableMinWide}>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Product Name</TableHeaderCell>
                      <TableHeaderCell>Quantity</TableHeaderCell>
                      <TableHeaderCell>MRP</TableHeaderCell>
                      <TableHeaderCell>Selling Price</TableHeaderCell>
                      <TableHeaderCell>Discount</TableHeaderCell>
                      <TableHeaderCell>Additional Discount</TableHeaderCell>
                      <TableHeaderCell>Scheme/Deal</TableHeaderCell>
                      {billingMode === 'REGULAR' ? <TableHeaderCell>CGST%</TableHeaderCell> : null}
                      {billingMode === 'REGULAR' ? <TableHeaderCell>SGST%</TableHeaderCell> : null}
                      <TableHeaderCell>Total</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {checkoutData.items.map((item, index: number) => {
                      const discountAmount =
                        (item.maximumRetailPrice - item.priceToRetail) * item.quantity;
                      return (
                        <TableRow key={index}>
                          <TableCell label="Product Name">
                            <Text weight="medium">{item.name}</Text>
                            {item.extras?.length ? (
                              <Text variant="caption" color="secondary">
                                {item.extras.map((extra) => extra.name).join(', ')}
                              </Text>
                            ) : null}
                          </TableCell>
                          <TableCell label="Quantity">{item.quantity}</TableCell>
                          <TableCell label="MRP">₹{item.maximumRetailPrice.toFixed(2)}</TableCell>
                          <TableCell label="Selling Price">
                            ₹{item.priceToRetail.toFixed(2)}
                          </TableCell>
                          <TableCell label="Discount">₹{discountAmount.toFixed(2)}</TableCell>
                          <TableCell label="Additional Discount">
                            {item.saleAdditionalDiscount !== null &&
                            item.saleAdditionalDiscount !== undefined
                              ? `${item.saleAdditionalDiscount.toFixed(2)}%`
                              : '—'}
                          </TableCell>
                          <TableCell label="Scheme/Deal">{schemeLabel(item)}</TableCell>
                          {billingMode === 'REGULAR' ? (
                            <TableCell label="CGST%">
                              {item.cgst !== null && item.cgst !== undefined
                                ? `${item.cgst}%`
                                : '—'}
                            </TableCell>
                          ) : null}
                          {billingMode === 'REGULAR' ? (
                            <TableCell label="SGST%">
                              {item.sgst !== null && item.sgst !== undefined
                                ? `${item.sgst}%`
                                : '—'}
                            </TableCell>
                          ) : null}
                          <TableCell label="Total">₹{item.totalAmount.toFixed(2)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Box>
            </Stack>
          </CardBody>
        </Card>

        <Card data-guide={CHECKOUT_MARKS.summary}>
          <CardBody>
            <Stack gap="md">
              <Text variant="heading3" weight="semibold">
                Summary
              </Text>
              <Stack gap="sm">
                <SummaryRow label="Subtotal:" value={`₹${checkoutData.subTotal.toFixed(2)}`} />
                {isCompleted ? (
                  <>
                    {(checkoutData.deliveryCharge ?? 0) > 0 ? (
                      <SummaryRow
                        label="Delivery charge:"
                        value={`₹${(checkoutData.deliveryCharge ?? 0).toFixed(2)}`}
                      />
                    ) : null}
                    {(checkoutData.otherCharges ?? 0) > 0 ? (
                      <SummaryRow
                        label="Other charges:"
                        value={`₹${(checkoutData.otherCharges ?? 0).toFixed(2)}`}
                      />
                    ) : null}
                  </>
                ) : (
                  <SaleChargesFields
                    key={checkoutData.purchaseId}
                    purchaseId={checkoutData.purchaseId}
                    bill={checkoutData}
                    onSaved={setCheckoutData}
                    onError={notifyError}
                    disabled={isProcessingPayment || isUpdating}
                    estimate={checkoutData.documentType === 'ESTIMATE'}
                  />
                )}
                {checkoutData.sgstAmount !== undefined && checkoutData.sgstAmount > 0 ? (
                  <SummaryRow
                    label={`${gstAmountRowLabel('SGST', sgstPercentage)}:`}
                    value={`₹${checkoutData.sgstAmount.toFixed(2)}`}
                  />
                ) : null}
                {checkoutData.cgstAmount !== undefined && checkoutData.cgstAmount > 0 ? (
                  <SummaryRow
                    label={`${gstAmountRowLabel('CGST', cgstPercentage)}:`}
                    value={`₹${checkoutData.cgstAmount.toFixed(2)}`}
                  />
                ) : null}
                {((checkoutData.taxTotal ?? 0) !== 0 ||
                  (checkoutData.sgstAmount ?? 0) !== 0 ||
                  (checkoutData.cgstAmount ?? 0) !== 0) && (
                  <SummaryRow
                    label={
                      (checkoutData.chargesTax ?? 0) > 0
                        ? `Tax (incl. ₹${(checkoutData.chargesTax ?? 0).toFixed(2)} on charges):`
                        : 'Tax:'
                    }
                    value={`₹${checkoutData.taxTotal.toFixed(2)}`}
                  />
                )}
                {checkoutData.saleAdditionalDiscountTotal !== 0 &&
                checkoutData.saleAdditionalDiscountTotal != null ? (
                  <SummaryRow
                    label={
                      checkoutData.saleAdditionalDiscountTotal > 0
                        ? 'Additional Discount:'
                        : 'Additional (markup):'
                    }
                    value={
                      checkoutData.saleAdditionalDiscountTotal > 0
                        ? `-₹${checkoutData.saleAdditionalDiscountTotal.toFixed(2)}`
                        : `+₹${Math.abs(checkoutData.saleAdditionalDiscountTotal).toFixed(2)}`
                    }
                  />
                ) : null}
                <SummaryRow
                  label="Grand Total:"
                  value={`₹${checkoutData.grandTotal.toFixed(2)}`}
                  total
                />
                {hasPrepaid ? (
                  <>
                    <SummaryRow
                      label="Paid at the table:"
                      value={`₹${(checkoutData.prepaidAmount ?? 0).toFixed(2)}`}
                    />
                    <SummaryRow label="Balance due:" value={`₹${toCollect.toFixed(2)}`} total />
                    {toReturn > 0 ? (
                      <SummaryRow label="Return to guest:" value={`₹${toReturn.toFixed(2)}`} />
                    ) : null}
                  </>
                ) : null}
                {showProfit &&
                  (checkoutData.totalCost != null ||
                    checkoutData.revenueAfterTax != null ||
                    checkoutData.totalProfit != null ||
                    checkoutData.marginPercent != null) && (
                    <>
                      <Box className={productChrome.sectionDivider} />
                      <SummaryRow
                        label="Total Cost:"
                        value={`₹${(checkoutData.totalCost ?? 0).toFixed(2)}`}
                      />
                      {checkoutData.revenueAfterTax != null ? (
                        <SummaryRow
                          label="Revenue (after tax):"
                          value={`₹${checkoutData.revenueAfterTax.toFixed(2)}`}
                        />
                      ) : null}
                      {checkoutData.totalProfit != null ? (
                        <SummaryRow
                          label="Profit:"
                          value={`₹${checkoutData.totalProfit.toFixed(2)}`}
                        />
                      ) : null}
                      {checkoutData.marginPercent != null ? (
                        <SummaryRow
                          label="Margin:"
                          value={`${checkoutData.marginPercent.toFixed(1)}%`}
                        />
                      ) : null}
                    </>
                  )}
              </Stack>
            </Stack>
          </CardBody>
        </Card>

        {checkoutData.status !== 'COMPLETED' && (
          <Card>
            <CardBody>
              <Stack gap="md">
                <Text variant="heading3" weight="semibold">
                  Payment
                </Text>

                {nothingToCollect ? (
                  <Text variant="caption" color="secondary">
                    Nothing left to collect.
                  </Text>
                ) : (
                  <Box data-payment-split="" data-guide={CHECKOUT_MARKS.payment}>
                    <PaymentMethodSplit
                      context="sale"
                      title="How was this bill settled?"
                      intro="Pick one of the six tenders. For split sales (e.g. Credit + Cash), enter the deposit and the remainder posts to Credit balances."
                      total={grandTotalNum}
                      value={{ method: paymentMethod, split: paymentSplit }}
                      onChange={(next) => {
                        setPaymentMethod(next.method);
                        setPaymentSplit(next.split);
                      }}
                      disabled={isProcessingPayment || isUpdating}
                    />
                  </Box>
                )}

                {cashDueNow > 0 ? (
                  <CashReceivedField
                    cashDue={cashDueNow}
                    value={cashReceived}
                    onChange={setCashReceived}
                    disabled={isProcessingPayment || isUpdating}
                  />
                ) : null}

                {paymentMethod && isCreditMethod(paymentMethod) && paymentSplit.creditAmount > 0 ? (
                  <Text variant="caption" color="secondary" className={productChrome.helperLine}>
                    <Link to="/dashboard/credit">
                      <Text as="span" className={productChrome.creditLink}>
                        Credit balances
                      </Text>
                    </Link>{' '}
                    ·{' '}
                    <Text as="span" weight="semibold">
                      Owes you
                    </Text>{' '}
                    ₹{paymentSplit.creditAmount.toFixed(2)}
                  </Text>
                ) : null}

                {entryCards ? null : completeButton}
              </Stack>
            </CardBody>
          </Card>
        )}

        <Inline justify="center" width="full" padding="md">
          <Button
            variant="outline"
            data-checkout-back=""
            data-guide={CHECKOUT_MARKS.back}
            onClick={handleGoBack}
            disabled={isUpdating}
            loading={isUpdating}
          >
            {isUpdating
              ? 'Updating...'
              : table && isCompleted
              ? 'Back to Dine In'
              : table
              ? // The table's order panel opens over the board (cafe-dine-in-ux F8).
                'Back to table'
              : 'Go Back and Sell'}
          </Button>
        </Inline>

        {entryCards && checkoutData.status !== 'COMPLETED' ? (
          <StickyActionBar>
            <Text weight="bold">Total ₹{checkoutData.grandTotal.toFixed(2)}</Text>
            {completeButton}
          </StickyActionBar>
        ) : null}
      </Stack>

      {table && paidParty ? (
        <FoodServedDialog
          tableName={table.tableName}
          groupId={paidParty}
          onClose={() => setPaidParty(null)}
        />
      ) : null}

      {checkoutData?.purchaseId && (
        <PrintInvoiceModal
          isOpen={showPrintModal}
          onClose={() => setShowPrintModal(false)}
          purchaseId={checkoutData.purchaseId}
          invoiceNo={checkoutData.invoiceNo}
          onError={(msg) => msg && notifyError(msg)}
          onSuccess={(msg) => msg && notifySuccess(msg)}
          onInfo={(msg) => msg && notifyInfo(msg)}
        />
      )}
    </Stack>
  );
}
