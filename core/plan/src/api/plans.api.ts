import { apiClient, isApiError } from '@inventory-platform/api-client';
import type { ApiResponse, ShopEntitlementsResponse } from '@inventory-platform/contracts';
import type {
  AddOnResponse,
  CampaignResponse,
  CreatePlanCheckoutInput,
  PaymentConfigResponse,
  PlanCheckoutResponse,
  PlanOrderResultResponse,
  PlanOrderStatusResponse,
  PlanResponse,
  PlanTransactionResponse,
  QuoteRequest,
  QuoteResponse,
  ReferralRewardsResponse,
  ReferralSummaryResponse,
  ShopPlanStatusResponse,
  UsageResponse,
  VerifyPlanPaymentRequest,
  VerifyPlanPaymentResponse,
  VoucherCheckResponse,
  WalletResponse,
} from '@inventory-platform/plan/types';
import { PLAN_ENDPOINTS } from './endpoints';

export const plansApi = {
  list: async (): Promise<PlanResponse[]> => {
    const response = await apiClient.get<ApiResponse<PlanResponse[]>>(PLAN_ENDPOINTS.BASE);
    return response.data;
  },

  /** The plans of the signed-in shop's business type; the public list never holds HR plans. */
  listForShop: async (): Promise<PlanResponse[]> => {
    try {
      const response = await apiClient.get<ApiResponse<PlanResponse[]>>(
        PLAN_ENDPOINTS.SHOP_AVAILABLE,
      );
      return response.data;
    } catch (error) {
      // An older API has no such address.
      if (isApiError(error) && error.status === 404) return plansApi.list();
      throw error;
    }
  },

  getById: async (planId: string): Promise<PlanResponse> => {
    const response = await apiClient.get<ApiResponse<PlanResponse>>(PLAN_ENDPOINTS.BY_ID(planId));
    return response.data;
  },

  getShopStatus: async (): Promise<ShopPlanStatusResponse> => {
    const response = await apiClient.get<ApiResponse<ShopPlanStatusResponse>>(
      PLAN_ENDPOINTS.SHOP_STATUS,
    );
    return response.data;
  },

  getSuggestedPlan: async (shopId: string): Promise<PlanResponse | null> => {
    const response = await apiClient.get<ApiResponse<PlanResponse | null>>(
      PLAN_ENDPOINTS.SHOP_SUGGESTED(shopId),
    );
    return response.data;
  },

  getUsage: async (): Promise<UsageResponse> => {
    const response = await apiClient.get<ApiResponse<UsageResponse>>(PLAN_ENDPOINTS.SHOP_USAGE);
    return response.data;
  },

  /** Features and limits the shop's plan grants; drives nav and route gating. */
  getShopEntitlements: async (): Promise<ShopEntitlementsResponse> => {
    const response = await apiClient.get<ApiResponse<ShopEntitlementsResponse>>(
      PLAN_ENDPOINTS.SHOP_ENTITLEMENTS,
    );
    return response.data;
  },

  listTransactions: async (): Promise<PlanTransactionResponse[]> => {
    const response = await apiClient.get<ApiResponse<PlanTransactionResponse[]>>(
      PLAN_ENDPOINTS.SHOP_TRANSACTIONS,
    );
    return response.data;
  },

  getWallet: async (): Promise<WalletResponse> => {
    const response = await apiClient.get<ApiResponse<WalletResponse>>(PLAN_ENDPOINTS.SHOP_WALLET);
    return response.data;
  },

  getReferralSummary: async (): Promise<ReferralSummaryResponse> => {
    const response = await apiClient.get<ApiResponse<ReferralSummaryResponse>>(
      PLAN_ENDPOINTS.REFERRALS_ME,
    );
    return response.data;
  },

  getReferralRewards: async (): Promise<ReferralRewardsResponse> => {
    const response = await apiClient.get<ApiResponse<ReferralRewardsResponse>>(
      PLAN_ENDPOINTS.REFERRAL_REWARDS,
    );
    return response.data;
  },

  getPaymentConfig: async (): Promise<PaymentConfigResponse> => {
    const response = await apiClient.get<ApiResponse<PaymentConfigResponse>>(
      PLAN_ENDPOINTS.PAYMENT_CONFIG,
    );
    return response.data;
  },

  createCheckout: async ({
    request,
    idempotencyKey,
  }: CreatePlanCheckoutInput): Promise<PlanCheckoutResponse> => {
    const response = await apiClient.post<ApiResponse<PlanCheckoutResponse>>(
      PLAN_ENDPOINTS.PAYMENT_CHECKOUT,
      request,
      { headers: { 'Idempotency-Key': idempotencyKey } },
    );
    return response.data;
  },

  /** The add-on catalogue; with a plan code each add-on says whether a cart for that plan can take it. */
  listAddOns: async (planCode?: string | null): Promise<AddOnResponse[]> => {
    const response = await apiClient.get<ApiResponse<AddOnResponse[]>>(
      PLAN_ENDPOINTS.ADDONS,
      planCode ? { planCode } : undefined,
    );
    return response.data;
  },

  /** Add-ons this shop can buy on their own for its current plan, each with `eligible`. */
  listAddOnOptions: async (): Promise<AddOnResponse[]> => {
    const response = await apiClient.get<ApiResponse<AddOnResponse[]>>(
      PLAN_ENDPOINTS.ADDON_OPTIONS,
    );
    return response.data;
  },

  validateVoucher: async (code: string): Promise<VoucherCheckResponse> => {
    const response = await apiClient.get<ApiResponse<VoucherCheckResponse>>(
      PLAN_ENDPOINTS.VOUCHER_VALIDATE,
      { code },
    );
    return response.data;
  },

  quote: async (data: QuoteRequest): Promise<QuoteResponse> => {
    const response = await apiClient.post<ApiResponse<QuoteResponse>>(
      PLAN_ENDPOINTS.ORDER_QUOTE,
      data,
    );
    return response.data;
  },

  getActiveCampaign: async (): Promise<CampaignResponse | null> => {
    const response = await apiClient.get<ApiResponse<CampaignResponse | null>>(
      PLAN_ENDPOINTS.CAMPAIGN_ACTIVE,
    );
    return response.data ?? null;
  },

  verifyPayment: async (data: VerifyPlanPaymentRequest): Promise<VerifyPlanPaymentResponse> => {
    const response = await apiClient.post<ApiResponse<VerifyPlanPaymentResponse>>(
      PLAN_ENDPOINTS.PAYMENT_VERIFY,
      data,
    );
    return response.data;
  },

  /** Cancel the shop's own unpaid order; the API releases its voucher and wallet holds. */
  cancelOrder: async (orderId: string): Promise<PlanOrderStatusResponse> => {
    const response = await apiClient.post<ApiResponse<PlanOrderStatusResponse>>(
      PLAN_ENDPOINTS.ORDER_CANCEL(orderId),
    );
    return response.data;
  },

  /** The shop's own order as the payment result page shows it. */
  getOrderResult: async (orderId: string): Promise<PlanOrderResultResponse> => {
    const response = await apiClient.get<ApiResponse<PlanOrderResultResponse>>(
      PLAN_ENDPOINTS.ORDER_BY_ID(orderId),
    );
    return response.data;
  },

  /** The payment receipt PDF of the shop's own paid order, made by the API. */
  downloadReceipt: (orderId: string): Promise<Blob> =>
    apiClient.getBlob(PLAN_ENDPOINTS.ORDER_RECEIPT(orderId)),
};
