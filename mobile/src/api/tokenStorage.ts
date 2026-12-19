import * as SecureStore from 'expo-secure-store';
import { SECURE_STORE_KEYS } from '@/constants';
import type { Language } from '@/types';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * Strictly uses Expo SecureStore for authentication tokens and language preference.
 * AsyncStorage is never used for credentials or session tokens.
 */
export const tokenStorage = {
  async getAccessToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
    } catch {
      return null;
    }
  },

  async getRefreshToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN);
    } catch {
      return null;
    }
  },

  async setTokens(tokens: TokenPair): Promise<void> {
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN, tokens.accessToken);
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN, tokens.refreshToken);
    try {
      await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.LEGACY_AUTH_TOKEN);
    } catch {
      // ignore legacy cleanup error
    }
  },

  async clearTokens(): Promise<void> {
    await Promise.allSettled([
      SecureStore.deleteItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN),
      SecureStore.deleteItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN),
      SecureStore.deleteItemAsync(SECURE_STORE_KEYS.LEGACY_AUTH_TOKEN),
    ]);
  },

  async getLanguage(): Promise<Language | null> {
    try {
      const value = await SecureStore.getItemAsync(SECURE_STORE_KEYS.LANGUAGE);
      if (value === 'mr' || value === 'MR') return 'MR';
      if (value === 'en' || value === 'EN') return 'EN';
      return null;
    } catch {
      return null;
    }
  },

  async setLanguage(language: Language): Promise<void> {
    await SecureStore.setItemAsync(
      SECURE_STORE_KEYS.LANGUAGE,
      language === 'MR' ? 'mr' : 'en',
    );
  },
};
