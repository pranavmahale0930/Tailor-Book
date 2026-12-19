import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
import { API_BASE_URL } from '@/constants';
import { tokenStorage, type TokenPair } from './tokenStorage';
import type { ApiResponse, AuthSession } from '@/types';

type RetriableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

export interface ApiClientDependencies {
  baseURL?: string;
  getAccessToken: () => Promise<string | null>;
  getRefreshToken: () => Promise<string | null>;
  setTokens: (tokens: TokenPair) => Promise<void>;
  clearTokens: () => Promise<void>;
  onSessionExpired?: () => void;
  onSessionRefreshed?: (session: AuthSession) => void;
  performRefresh?: (refreshToken: string) => Promise<AuthSession>;
}

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

function shouldSkipRefresh(url?: string): boolean {
  if (!url) return false;
  return SKIP_REFRESH_PATHS.some((path) => url.includes(path));
}

export function createApiClient(deps: ApiClientDependencies): {
  apiClient: AxiosInstance;
  refreshAccessToken: () => Promise<string | null>;
} {
  const baseURL = deps.baseURL ?? API_BASE_URL;

  const bareClient = axios.create({
    baseURL,
    timeout: 20000,
    headers: { 'Content-Type': 'application/json' },
  });

  const apiClient = axios.create({
    baseURL,
    timeout: 20000,
    headers: { 'Content-Type': 'application/json' },
  });

  // Single-flight promise prevents concurrent refresh races when multiple requests return 401 simultaneously.
  let refreshPromise: Promise<string | null> | null = null;

  const runRefresh = async (): Promise<string | null> => {
    const refreshToken = await deps.getRefreshToken();
    if (!refreshToken) {
      await deps.clearTokens();
      deps.onSessionExpired?.();
      return null;
    }

    try {
      const session = deps.performRefresh
        ? await deps.performRefresh(refreshToken)
        : (
            await bareClient.post<ApiResponse<AuthSession>>('/auth/refresh', {
              refreshToken,
            })
          ).data.data;

      await deps.setTokens({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });
      deps.onSessionRefreshed?.(session);
      return session.accessToken;
    } catch (refreshError) {
      const status = (refreshError as AxiosError)?.response?.status;
      if (status === 401 || status === 403) {
        // Refresh token expired (30d inactivity), revoked, or invalid — end session.
        await deps.clearTokens();
        deps.onSessionExpired?.();
        return null;
      }
      // Transient network or 5xx error: keep SecureStore tokens intact so the user stays signed in.
      throw refreshError;
    }
  };

  const refreshAccessToken = (): Promise<string | null> => {
    if (!refreshPromise) {
      refreshPromise = runRefresh().finally(() => {
        refreshPromise = null;
      });
    }
    return refreshPromise;
  };

  apiClient.interceptors.request.use(async (config) => {
    if (!shouldSkipRefresh(config.url)) {
      const accessToken = await deps.getAccessToken();
      if (accessToken && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${accessToken}`;
      }
    }
    return config;
  });

  apiClient.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const status = error.response?.status;
      const originalRequest = error.config as RetriableConfig | undefined;

      if (
        status !== 401 ||
        !originalRequest ||
        originalRequest._retry ||
        shouldSkipRefresh(originalRequest.url)
      ) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        const newAccessToken = await refreshAccessToken();
        if (!newAccessToken) {
          return Promise.reject(error);
        }

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    },
  );

  return { apiClient, refreshAccessToken };
}

let unauthorizedHandler: (() => void) | null = null;
let sessionRefreshedHandler: ((session: AuthSession) => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function setSessionRefreshedHandler(handler: ((session: AuthSession) => void) | null) {
  sessionRefreshedHandler = handler;
}

const defaultClient = createApiClient({
  getAccessToken: () => tokenStorage.getAccessToken(),
  getRefreshToken: () => tokenStorage.getRefreshToken(),
  setTokens: (tokens) => tokenStorage.setTokens(tokens),
  clearTokens: () => tokenStorage.clearTokens(),
  onSessionExpired: () => unauthorizedHandler?.(),
  onSessionRefreshed: (session) => sessionRefreshedHandler?.(session),
});

export const apiClient = defaultClient.apiClient;
export const refreshAccessToken = defaultClient.refreshAccessToken;
