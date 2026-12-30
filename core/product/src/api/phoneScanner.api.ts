import axios from 'axios';
import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type {
  PhoneScanResult,
  PhoneScannerClaim,
  PhoneScannerPairing,
  PhoneScannerScans,
  PhoneScannerStatus,
} from '../model/phoneScanner.types';
import { PHONE_SCANNER_ENDPOINTS } from './endpoints';
import { MOBILE_BASE_URL } from './upload.api';

/** The computer's side (signed in, Scan & Sell). */
export const phoneScannerApi = {
  /** A new session with a QR and a code; `replacesSessionId` (this computer's old one) ends. */
  create: async (replacesSessionId?: string | null): Promise<PhoneScannerPairing> => {
    const response = await apiClient.post<ApiResponse<PhoneScannerPairing>>(
      PHONE_SCANNER_ENDPOINTS.SESSIONS,
      { replacesSessionId: replacesSessionId ?? null },
    );
    return response.data;
  },

  /** A new QR and code for the same session ("Pair another phone", or the code ran out). */
  newPairing: async (sessionId: string): Promise<PhoneScannerPairing> => {
    const response = await apiClient.post<ApiResponse<PhoneScannerPairing>>(
      PHONE_SCANNER_ENDPOINTS.PAIRING(sessionId),
    );
    return response.data;
  },

  scans: async (sessionId: string, after: number): Promise<PhoneScannerScans> => {
    const response = await apiClient.get<ApiResponse<PhoneScannerScans>>(
      PHONE_SCANNER_ENDPOINTS.SCANS(sessionId),
      { after: String(after) },
    );
    return response.data;
  },

  end: async (sessionId: string): Promise<void> => {
    await apiClient.delete<ApiResponse<string>>(PHONE_SCANNER_ENDPOINTS.SESSION(sessionId));
  },
};

/** Header carrying the phone's session token; never put in a URL. */
export const PHONE_SCANNER_TOKEN_HEADER = 'X-Scanner-Token';

/** The phone's side (`/m/scan`, no login): its token travels in a header. */
export const phoneScannerDeviceApi = {
  claim: async (pair: { pairSecret?: string; pairCode?: string }): Promise<PhoneScannerClaim> => {
    const response = await axios.post<ApiResponse<PhoneScannerClaim>>(
      `${MOBILE_BASE_URL}${PHONE_SCANNER_ENDPOINTS.CLAIM}`,
      pair,
    );
    return response.data.data;
  },

  scan: async (deviceToken: string, barcode: string): Promise<PhoneScanResult> => {
    const response = await axios.post<ApiResponse<PhoneScanResult>>(
      `${MOBILE_BASE_URL}${PHONE_SCANNER_ENDPOINTS.SCAN}`,
      { barcode },
      { headers: { [PHONE_SCANNER_TOKEN_HEADER]: deviceToken } },
    );
    return response.data.data;
  },

  status: async (deviceToken: string): Promise<PhoneScannerStatus> => {
    const response = await axios.get<ApiResponse<PhoneScannerStatus>>(
      `${MOBILE_BASE_URL}${PHONE_SCANNER_ENDPOINTS.STATUS}`,
      { headers: { [PHONE_SCANNER_TOKEN_HEADER]: deviceToken } },
    );
    return response.data.data;
  },
};

/** The server's message on a failed phone call, or `fallback`; `status` 401 = not connected. */
export function phoneScannerProblem(
  error: unknown,
  fallback: string,
): { message: string; status?: number } {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: string; data?: { message?: string } }
      | undefined;
    const message = data?.error || data?.data?.message;
    return { message: message || fallback, status: error.response?.status };
  }
  return { message: fallback };
}
