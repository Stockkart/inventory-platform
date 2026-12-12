import type { LoginDto, SignupDto, User, Shop } from './auth.types.js';

export interface AuthState {
  user: User | null;
  shop: Shop | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginDto) => Promise<void>;
  signup: (data: SignupDto) => Promise<void>;
  logout: () => Promise<void>;
  /** Drop local session without calling the logout API (e.g. expired token). */
  clearSession: () => void;
  fetchCurrentUser: () => Promise<void>;
  switchActiveShop: (shopId: string) => Promise<void>;
  /**
   * Marks a page tour or checklist as seen: shown as seen at once, saved on the account, and
   * taken back if the save fails (so it is offered again on a later app load). Never throws.
   */
  markGuideSeen: (id: string) => Promise<void>;
  /**
   * The user's seen list, re-read from the server at most once per app load (the stored copy of
   * the user is not re-read on reload, so it can be behind another device). Null when it cannot
   * be known: signed out, the request failed, or the server is older than the feature. Never
   * signs the user out.
   */
  refreshSeenGuides: () => Promise<string[] | null>;
  clearError: () => void;
}

export * from './auth.types.js';
