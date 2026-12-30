import axios from 'axios';
import { apiClient } from '@inventory-platform/api-client';
import type {
  AddToCartDto,
  CartResponse,
  CashChangeRequest,
  CashChangeResponse,
  CreateQuotationDto,
  QuotationListResponse,
  UpdateCartChargesDto,
  UpdateCartStatusDto,
} from '@inventory-platform/product/types';
import type { ApiResponse } from '@inventory-platform/contracts';
import { CART_ENDPOINTS, INVOICE_ENDPOINTS, type PrinterType } from './endpoints';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

export const cartApi = {
  /** One bill, or without an id the user's latest open one, which may skip cafe table bills. */
  get: async (
    purchaseId?: string,
    options?: { excludeTableBills?: boolean },
  ): Promise<CartResponse> => {
    const queryParams: Record<string, string> = {};
    if (purchaseId) {
      queryParams.purchaseId = purchaseId;
    }
    if (options?.excludeTableBills) {
      queryParams.excludeTableBills = 'true';
    }
    const response = await apiClient.get<ApiResponse<CartResponse>>(
      CART_ENDPOINTS.BASE,
      Object.keys(queryParams).length > 0 ? queryParams : undefined,
    );
    return response.data;
  },

  listQuotations: async (): Promise<QuotationListResponse> => {
    const response = await apiClient.get<ApiResponse<QuotationListResponse>>(
      CART_ENDPOINTS.QUOTATIONS,
    );
    return response.data;
  },

  createQuotation: async (data: CreateQuotationDto): Promise<CartResponse> => {
    const response = await apiClient.post<ApiResponse<CartResponse>>(
      CART_ENDPOINTS.QUOTATIONS,
      data,
    );
    return response.data;
  },

  cancelQuotation: async (purchaseId: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(CART_ENDPOINTS.QUOTATION_BY_ID(purchaseId));
  },

  add: async (data: AddToCartDto): Promise<CartResponse> => {
    const response = await apiClient.post<ApiResponse<CartResponse>>(CART_ENDPOINTS.ADD, data);
    return response.data;
  },

  /** Delivery / other charges on an open bill, with how GST is charged on them. */
  updateCharges: async (data: UpdateCartChargesDto): Promise<CartResponse> => {
    const response = await apiClient.put<ApiResponse<CartResponse>>(CART_ENDPOINTS.CHARGES, data);
    return response.data;
  },

  /** The kitchen note of one unsent cafe line; blank takes it off. */
  setLineNote: async (
    purchaseId: string,
    line: { sellableRef: string; lineRef?: string | null; note: string },
  ): Promise<CartResponse> => {
    const response = await apiClient.put<ApiResponse<CartResponse>>(
      CART_ENDPOINTS.LINE_NOTE(purchaseId),
      line,
    );
    return response.data;
  },

  updateStatus: async (data: UpdateCartStatusDto): Promise<CartResponse> => {
    const response = await apiClient.put<ApiResponse<CartResponse>>(CART_ENDPOINTS.STATUS, data);
    return response.data;
  },

  /** The change to hand back for cash on screen; read-only, the sale recomputes it. */
  previewCashChange: async (request: CashChangeRequest): Promise<CashChangeResponse> => {
    const response = await apiClient.post<ApiResponse<CashChangeResponse>>(
      CART_ENDPOINTS.CASH_CHANGE,
      request,
    );
    return response.data;
  },

  getInvoicePdf: async (purchaseId: string, printerType?: PrinterType): Promise<Blob> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const shopId = typeof window !== 'undefined' ? localStorage.getItem('x_shop_id') : null;

    const response = await axios.get(
      `${API_BASE_URL}${INVOICE_ENDPOINTS.PDF(purchaseId, printerType)}`,
      {
        responseType: 'blob',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
          ...(shopId ? { 'X-Shop-Id': shopId } : {}),
        },
      },
    );

    return response.data;
  },

  getInvoiceDotMatrixText: async (purchaseId: string): Promise<Blob> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const shopId = typeof window !== 'undefined' ? localStorage.getItem('x_shop_id') : null;

    const response = await axios.get(`${API_BASE_URL}${INVOICE_ENDPOINTS.DOT_MATRIX(purchaseId)}`, {
      responseType: 'blob',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        ...(shopId ? { 'X-Shop-Id': shopId } : {}),
      },
    });

    return response.data;
  },
};
