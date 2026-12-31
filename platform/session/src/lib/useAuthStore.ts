import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '../api/auth.api';
import { usersApi } from '../api/users.api';
import { apiClient } from '@inventory-platform/api-client';
import type { LoginDto, SignupDto, AuthState } from '../model/index.js';
import { useVerticalSchemaStore } from './useVerticalSchemaStore';
import { usePlanStatusStore } from './usePlanStatusStore';
import { useShopAccessStore } from './useShopAccessStore';

function deriveShopFromUser(
  user: { shopId: string | null; shops?: Array<{ shopId: string; shopName: string }> } | null,
): { name?: string } | null {
  if (!user?.shopId || !user.shops?.length) return null;
  const active = user.shops.find((s) => s.shopId === user.shopId);
  return active ? { name: active.shopName } : null;
}

/**
 * The user whose `seenGuides` came from the server during this app load (login, `/auth/me`), and
 * the one quiet re-read made when it did not. Module state on purpose: it must not survive a
 * reload, because the stored copy of the user does.
 */
let seenGuidesFreshFor: string | null = null;
let seenGuidesRefresh: { userId: string; promise: Promise<string[] | null> } | null = null;

function noteUserLoaded(user: { userId: string; seenGuides?: string[] } | null | undefined) {
  seenGuidesFreshFor = user && Array.isArray(user.seenGuides) ? user.userId : null;
  seenGuidesRefresh = null;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      shop: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (credentials: LoginDto) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.login(credentials);
          const user = response.user;
          const shop = deriveShopFromUser(user) ?? response.shop;
          if (user?.shopId) {
            apiClient.setShopId(user.shopId);
          }
          useVerticalSchemaStore.getState().clear();
          useShopAccessStore.getState().clear();
          noteUserLoaded(user);
          set({
            user,
            shop,
            token: response.accessToken,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Login failed';
          set({
            isLoading: false,
            error: errorMessage,
            isAuthenticated: false,
          });
          throw error;
        }
      },

      signup: async (data: SignupDto) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.signup(data);
          // Prefer API phone; fall back to signup payload so onboarding can prefill
          // even if an older backend omitted phone on the response.
          const user = {
            ...response.user,
            phone: response.user?.phone || data.phone || undefined,
          };
          noteUserLoaded(user);
          set({
            user,
            token: response.accessToken,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Signup failed';
          set({
            isLoading: false,
            error: errorMessage,
            isAuthenticated: false,
          });
          throw error;
        }
      },

      logout: async () => {
        set({ isLoading: true });
        try {
          const state = get();
          if (state.user?.userId && state.token) {
            await authApi.logout({
              userId: state.user.userId,
              accessToken: state.token,
            });
          }
        } catch {
          // Continue with logout even if API call fails
        } finally {
          get().clearSession();
        }
      },

      clearSession: () => {
        useVerticalSchemaStore.getState().clear();
        usePlanStatusStore.getState().clear();
        useShopAccessStore.getState().clear();
        apiClient.setToken(null);
        apiClient.setShopId(null);
        noteUserLoaded(null);
        set({
          user: null,
          shop: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
        });
      },

      fetchCurrentUser: async () => {
        set({ isLoading: true });
        try {
          const user = await authApi.getCurrentUser();
          const state = get();
          if (state.token) {
            apiClient.setToken(state.token);
          }
          const shop = deriveShopFromUser(user) ?? state.shop;
          if (user?.shopId) {
            apiClient.setShopId(user.shopId);
          }
          noteUserLoaded(user);
          set({
            user,
            shop,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to fetch user';
          get().clearSession();
          set({
            error: errorMessage,
          });
        }
      },

      switchActiveShop: async (shopId: string) => {
        set({ isLoading: true });
        try {
          await usersApi.setActiveShop(shopId);
          const user = await authApi.getCurrentUser();
          const shop = deriveShopFromUser(user) ?? null;
          // Only now: after a failed switch the current shop still needs its own answers.
          useVerticalSchemaStore.getState().clear();
          usePlanStatusStore.getState().clear();
          useShopAccessStore.getState().clear();
          apiClient.setShopId(shopId);
          noteUserLoaded(user);
          set({
            user,
            shop,
            isLoading: false,
            error: null,
          });
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to switch shop';
          set({ isLoading: false, error: errorMessage });
          throw error;
        }
      },

      markGuideSeen: async (id: string) => {
        const user = get().user;
        if (!user) return;
        const before = user.seenGuides;
        if (before?.includes(id)) return;
        set({ user: { ...user, seenGuides: [...(before ?? []), id] } });
        try {
          const saved = await authApi.markGuideSeen(id);
          const current = get().user;
          if (current?.userId === user.userId && Array.isArray(saved)) {
            set({ user: { ...current, seenGuides: saved } });
          }
        } catch {
          // Not saved: take it back, so it is offered again on a later app load. The caller has
          // already shown it once and must not show it again now.
          const current = get().user;
          if (current?.userId === user.userId) {
            set({
              user: { ...current, seenGuides: (current.seenGuides ?? []).filter((g) => g !== id) },
            });
          }
        }
      },

      refreshSeenGuides: async () => {
        const user = get().user;
        if (!user || !get().isAuthenticated) return null;
        if (seenGuidesFreshFor === user.userId) return user.seenGuides ?? null;
        if (seenGuidesRefresh?.userId !== user.userId) {
          const userId = user.userId;
          const promise = authApi
            .getCurrentUser()
            .then((fresh) => {
              const current = get().user;
              if (!current || current.userId !== userId || fresh.userId !== userId) return null;
              // An older server sends no list: leave the user as stored and report "not known".
              if (!Array.isArray(fresh.seenGuides)) return null;
              // Keep anything marked here while the request was in flight.
              const merged = [...fresh.seenGuides];
              for (const id of current.seenGuides ?? []) {
                if (!merged.includes(id)) merged.push(id);
              }
              seenGuidesFreshFor = userId;
              set({ user: { ...current, seenGuides: merged } });
              return merged;
            })
            // Offline, or an expired session (the 401 handler signs the user out by itself).
            .catch(() => null);
          // Kept for the rest of the app load, also when the answer was "not known": one
          // request per app load at most, never one per page.
          seenGuidesRefresh = { userId, promise };
        }
        return seenGuidesRefresh.promise;
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          apiClient.setToken(state.token);
        }
        if (state?.user?.shopId) {
          apiClient.setShopId(state.user.shopId);
        }
      },
    },
  ),
);
