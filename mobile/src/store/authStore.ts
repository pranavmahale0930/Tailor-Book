import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { SECURE_STORE_KEYS } from '@/constants';
import { authApi } from '@/api/auth.api';
import { setUnauthorizedHandler } from '@/api/client';
import i18n from '@/i18n';
import type { Language, Shop, User } from '@/types';

interface AuthState {
  token: string | null;
  user: User | null;
  shop: Shop | null;
  isHydrated: boolean;
  isAuthenticated: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: User, shop: Shop) => Promise<void>;
  updateSessionData: (user: User, shop: Shop) => void;
  setLanguageLocal: (language: Language) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  setUnauthorizedHandler(() => {
    void get().logout();
  });

  return {
    token: null,
    user: null,
    shop: null,
    isHydrated: false,
    isAuthenticated: false,

    async hydrate() {
      try {
        const storedLang = await SecureStore.getItemAsync(SECURE_STORE_KEYS.LANGUAGE);
        if (storedLang === 'mr' || storedLang === 'en') {
          await i18n.changeLanguage(storedLang);
        }

        const token = await SecureStore.getItemAsync(SECURE_STORE_KEYS.AUTH_TOKEN);
        if (!token) {
          set({ isHydrated: true, isAuthenticated: false, token: null, user: null, shop: null });
          return;
        }

        set({ token });
        const { user, shop } = await authApi.me();
        const lang = user.language === 'MR' ? 'mr' : 'en';
        if (!storedLang) {
          await i18n.changeLanguage(lang);
        }
        set({
          user,
          shop,
          isAuthenticated: true,
          isHydrated: true,
        });
      } catch {
        try {
          await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.AUTH_TOKEN);
        } catch {
          // ignore
        }
        set({
          token: null,
          user: null,
          shop: null,
          isAuthenticated: false,
          isHydrated: true,
        });
      }
    },

    async setSession(token, user, shop) {
      await SecureStore.setItemAsync(SECURE_STORE_KEYS.AUTH_TOKEN, token);
      const lang = user.language === 'MR' ? 'mr' : 'en';
      await SecureStore.setItemAsync(SECURE_STORE_KEYS.LANGUAGE, lang);
      await i18n.changeLanguage(lang);
      set({
        token,
        user,
        shop,
        isAuthenticated: true,
        isHydrated: true,
      });
    },

    updateSessionData(user, shop) {
      set({ user, shop });
    },

    async setLanguageLocal(language) {
      const lang = language === 'MR' ? 'mr' : 'en';
      await SecureStore.setItemAsync(SECURE_STORE_KEYS.LANGUAGE, lang);
      await i18n.changeLanguage(lang);
      const currentUser = get().user;
      if (currentUser) {
        set({ user: { ...currentUser, language } });
      }
    },

    async logout() {
      try {
        await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.AUTH_TOKEN);
      } catch {
        // ignore
      }
      set({
        token: null,
        user: null,
        shop: null,
        isAuthenticated: false,
      });
    },
  };
});
