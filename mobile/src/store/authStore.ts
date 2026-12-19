import { create } from 'zustand';
import { authApi } from '@/api/auth.api';
import {
  refreshAccessToken,
  setSessionRefreshedHandler,
  setUnauthorizedHandler,
} from '@/api/client';
import { tokenStorage } from '@/api/tokenStorage';
import i18n from '@/i18n';
import type { AuthSession, Language, Shop, User } from '@/types';

interface AuthState {
  token: string | null;
  user: User | null;
  shop: Shop | null;
  language: Language;
  isHydrated: boolean;
  isAuthenticated: boolean;
  hydrate: () => Promise<void>;
  setSession: (session: AuthSession) => Promise<void>;
  updateSessionData: (user: User, shop: Shop) => void;
  setLanguageLocal: (language: Language) => Promise<void>;
  clearLocalSession: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  setUnauthorizedHandler(() => {
    void get().clearLocalSession();
  });

  setSessionRefreshedHandler((session) => {
    set({
      token: session.accessToken,
      user: session.user,
      shop: session.shop,
      isAuthenticated: true,
    });
  });

  return {
    token: null,
    user: null,
    shop: null,
    language: 'EN',
    isHydrated: false,
    isAuthenticated: false,

    async hydrate() {
      try {
        // Default strictly to English on first launch.
        const storedLang = await tokenStorage.getLanguage();
        const initialLang: Language = storedLang === 'MR' ? 'MR' : 'EN';
        await i18n.changeLanguage(initialLang === 'MR' ? 'mr' : 'en');
        set({ language: initialLang });

        const [accessToken, refreshToken] = await Promise.all([
          tokenStorage.getAccessToken(),
          tokenStorage.getRefreshToken(),
        ]);

        if (!accessToken && !refreshToken) {
          set({
            isHydrated: true,
            isAuthenticated: false,
            token: null,
            user: null,
            shop: null,
          });
          return;
        }

        // If only a refresh token exists, rotate it first before fetching profile.
        let activeAccessToken = accessToken;
        if (!activeAccessToken && refreshToken) {
          activeAccessToken = await refreshAccessToken();
          if (!activeAccessToken) {
            set({
              isHydrated: true,
              isAuthenticated: false,
              token: null,
              user: null,
              shop: null,
            });
            return;
          }
        }

        // If access token expired while closed, Axios interceptor transparently refreshes & retries.
        const { user, shop } = await authApi.me();
        const latestAccessToken = await tokenStorage.getAccessToken();

        // Restore persisted account language if no explicit local preference was saved yet.
        const effectiveLang: Language = storedLang ?? (user.language === 'MR' ? 'MR' : 'EN');
        await tokenStorage.setLanguage(effectiveLang);
        await i18n.changeLanguage(effectiveLang === 'MR' ? 'mr' : 'en');

        set({
          token: latestAccessToken ?? activeAccessToken,
          user,
          shop,
          language: effectiveLang,
          isAuthenticated: true,
          isHydrated: true,
        });
      } catch (err) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 401 || status === 403) {
          await tokenStorage.clearTokens();
          set({
            token: null,
            user: null,
            shop: null,
            isAuthenticated: false,
            isHydrated: true,
          });
          return;
        }
        // On transient network error, stay signed out from view hydration only without wiping refresh token?
        // Wait: preserve tokens in SecureStore so next restart/retry can restore seamlessly!
        set({
          isHydrated: true,
        });
      }
    },

    async setSession(session) {
      await tokenStorage.setTokens({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });

      const accountLang: Language = session.user.language === 'MR' ? 'MR' : 'EN';
      await tokenStorage.setLanguage(accountLang);
      await i18n.changeLanguage(accountLang === 'MR' ? 'mr' : 'en');

      set({
        token: session.accessToken,
        user: session.user,
        shop: session.shop,
        language: accountLang,
        isAuthenticated: true,
        isHydrated: true,
      });
    },

    updateSessionData(user, shop) {
      set({ user, shop });
    },

    async setLanguageLocal(language) {
      // Never clears tokens or logs out the user.
      const normalized: Language = language === 'MR' ? 'MR' : 'EN';
      await tokenStorage.setLanguage(normalized);
      await i18n.changeLanguage(normalized === 'MR' ? 'mr' : 'en');
      const currentUser = get().user;
      set({
        language: normalized,
        ...(currentUser ? { user: { ...currentUser, language: normalized } } : {}),
      });
    },

    async clearLocalSession() {
      await tokenStorage.clearTokens();
      set({
        token: null,
        user: null,
        shop: null,
        isAuthenticated: false,
      });
    },

    async logout() {
      const refreshToken = await tokenStorage.getRefreshToken();
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Best-effort server revocation; always clear local SecureStore tokens.
      }
      await get().clearLocalSession();
    },
  };
});
