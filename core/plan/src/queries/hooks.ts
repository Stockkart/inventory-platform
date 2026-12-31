import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { useAuthStore, useIsHrShop } from '@inventory-platform/session';
import { isHrShop, type ShopEntitlementsResponse } from '@inventory-platform/contracts';
import type {
  AddOnResponse,
  CampaignResponse,
  CreatePlanCheckoutInput,
  PlanCheckoutResponse,
  PlanOrderResultResponse,
  PlanResponse,
  PlanTransactionResponse,
  QuoteRequest,
  QuoteResponse,
  ReferralRewardsResponse,
  ReferralSummaryResponse,
  ShopPlanStatusResponse,
  VerifyPlanPaymentRequest,
  VerifyPlanPaymentResponse,
  VoucherCheckResponse,
  WalletResponse,
} from '@inventory-platform/plan/types';
import { plansApi } from '../api/plans.api';
import { isPlanDataExceptQuote, planKeys } from './keys';
import { resultPollInterval } from '../checkout/resultPolling';

/** The public plan list (landing page, `/plans`). Dashboard pages use {@link useShopPlansQuery}. */
export function usePlansQuery(
  options?: Omit<UseQueryOptions<PlanResponse[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.list(),
    queryFn: () => plansApi.list(),
    ...options,
  });
}

/** Plans the signed-in shop can buy. */
export function useShopPlansQuery() {
  const shopId = useAuthStore((s) => s.user?.shopId ?? '');
  const hrShop = useIsHrShop();
  return useQuery({
    queryKey: planKeys.shopPlans(shopId),
    queryFn: () => plansApi.listForShop(),
    enabled: Boolean(shopId),
    // An older API answers with the public list, whose plans are not for an HR shop.
    select: (plans) => (hrShop ? plans.filter((plan) => isHrShop(plan.verticalId)) : plans),
  });
}

export function usePlanQuery(
  planId: string | null | undefined,
  options?: Omit<UseQueryOptions<PlanResponse>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.detail(planId ?? ''),
    queryFn: () => plansApi.getById(planId!),
    enabled: Boolean(planId),
    ...options,
  });
}

export function useShopPlanStatusQuery(
  options?: Omit<UseQueryOptions<ShopPlanStatusResponse>, 'queryKey' | 'queryFn'>,
) {
  const shopId = useAuthStore((s) => s.user?.shopId ?? '');
  return useQuery({
    queryKey: planKeys.shopStatus(shopId),
    queryFn: () => plansApi.getShopStatus(),
    ...options,
  });
}

/**
 * The signed-in shop's plan entitlements. Feeds the dashboard nav filter and route guard (the app
 * layout passes the data to the shell) and the plan pages. Off until a shop is selected. Payment
 * invalidates it through {@link planKeys}, so the nav updates without a reload.
 */
export function useShopEntitlementsQuery(
  options?: Omit<UseQueryOptions<ShopEntitlementsResponse>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  const shopId = useAuthStore((s) => s.user?.shopId ?? '');
  return useQuery({
    queryKey: planKeys.shopEntitlements(shopId),
    queryFn: () => plansApi.getShopEntitlements(),
    enabled: Boolean(shopId),
    ...options,
  });
}

export function usePlanTransactionsQuery(
  options?: Omit<UseQueryOptions<PlanTransactionResponse[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.transactions(),
    queryFn: () => plansApi.listTransactions(),
    ...options,
  });
}

/** Server-priced cart. Pass null until the cart has a plan. Keeps the last total visible while a cart edit re-prices. */
export function usePlanQuoteQuery(
  request: QuoteRequest | null,
  options?: Omit<UseQueryOptions<QuoteResponse>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery({
    queryKey: request ? planKeys.quote(request) : [...planKeys.all, 'quote', null],
    queryFn: () => {
      if (!request) throw new Error('Quote requested without a cart');
      return plansApi.quote(request);
    },
    enabled: request != null,
    placeholderData: keepPreviousData,
    ...options,
  });
}

/** A failed fetch simply hides the banner; it never blocks the page. */
export function useActiveCampaignQuery(
  options?: Omit<UseQueryOptions<CampaignResponse | null>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.activeCampaign(),
    queryFn: () => plansApi.getActiveCampaign(),
    staleTime: 60_000,
    retry: 1,
    ...options,
  });
}

/** Add-ons for a cart buying `planCode`, each marked eligible or not by the API. */
export function useAddOnsQuery(
  planCode: string | null,
  options?: Omit<UseQueryOptions<AddOnResponse[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.addOns(planCode),
    queryFn: () => plansApi.listAddOns(planCode),
    staleTime: 5 * 60_000,
    ...options,
  });
}

/** Add-ons the shop can buy on their own for its current plan (My Plan top-up). */
export function useAddOnOptionsQuery(
  options?: Omit<UseQueryOptions<AddOnResponse[]>, 'queryKey' | 'queryFn'>,
) {
  const shopId = useAuthStore((s) => s.user?.shopId ?? '');
  return useQuery({
    queryKey: planKeys.addOnOptions(shopId),
    queryFn: () => plansApi.listAddOnOptions(),
    staleTime: 60_000,
    ...options,
  });
}

export function useValidateVoucherMutation(
  options?: UseMutationOptions<VoucherCheckResponse, Error, string>,
) {
  return useMutation({
    mutationFn: (code) => plansApi.validateVoucher(code),
    ...options,
  });
}

export function useWalletQuery(
  options?: Omit<UseQueryOptions<WalletResponse>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.wallet(),
    queryFn: () => plansApi.getWallet(),
    ...options,
  });
}

export function useReferralSummaryQuery(
  options?: Omit<UseQueryOptions<ReferralSummaryResponse>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.referralSummary(),
    queryFn: () => plansApi.getReferralSummary(),
    ...options,
  });
}

export function useReferralRewardsQuery(
  options?: Omit<UseQueryOptions<ReferralRewardsResponse>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: planKeys.referralRewards(),
    queryFn: () => plansApi.getReferralRewards(),
    ...options,
  });
}

export function useCreatePlanCheckoutMutation(
  options?: UseMutationOptions<PlanCheckoutResponse, Error, CreatePlanCheckoutInput>,
) {
  return useMutation({
    mutationFn: (data) => plansApi.createCheckout(data),
    ...options,
  });
}

/** Cancel an abandoned unpaid order so its wallet and voucher holds come back at once. */
export function useCancelPlanOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => plansApi.cancelOrder(orderId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: planKeys.wallet() });
      void queryClient.invalidateQueries({ queryKey: planKeys.quotes() });
    },
  });
}

export function useVerifyPlanPaymentMutation(
  options?: UseMutationOptions<VerifyPlanPaymentResponse, Error, VerifyPlanPaymentRequest>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...options,
    mutationFn: (data) => plansApi.verifyPayment(data),
    // After the spread, so a caller's onSuccess runs alongside the invalidation, never instead.
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ predicate: isPlanDataExceptQuote });
      options?.onSuccess?.(...args);
    },
  });
}

/**
 * One order for the payment result page. Refetches every 3 s while the API says `polling`, for up
 * to 2 minutes from `pollStartedAt`; reset that to poll again ("Check again").
 */
export function usePlanOrderResultQuery(orderId: string | null, pollStartedAt: number) {
  return useQuery<PlanOrderResultResponse>({
    queryKey: planKeys.orderResult(orderId ?? ''),
    queryFn: () => plansApi.getOrderResult(orderId ?? ''),
    enabled: Boolean(orderId),
    retry: false,
    refetchInterval: (query) =>
      resultPollInterval(
        query.state.data?.polling,
        pollStartedAt,
        Date.now(),
        query.state.status === 'error' && query.state.data === undefined,
      ),
  });
}
