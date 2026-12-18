import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import i18n from '../i18n';
import { useAuthStore } from '../store/authStore';
import { AuthTokensResponse } from '../types/api';

function resolveLocalUrl(rawUrl: string): string {
  if (Platform.OS === 'web' || Platform.OS === 'ios') {
    return rawUrl.replace('://10.0.2.2', '://localhost');
  }
  return rawUrl;
}

export const API_BASE_URL = resolveLocalUrl(
  process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000/api/v1',
);

export const SOCKET_BASE_URL = resolveLocalUrl(
  process.env.EXPO_PUBLIC_SOCKET_URL ?? API_BASE_URL.replace(/\/api\/v1\/?$/, ''),
);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = useAuthStore.getState().refreshToken;
  if (!refreshToken) {
    await useAuthStore.getState().clearSession();
    return null;
  }

  if (!refreshPromise) {
    refreshPromise = axios
      .post<AuthTokensResponse>(`${API_BASE_URL}/auth/refresh`, { refreshToken })
      .then(async (res) => {
        await useAuthStore
          .getState()
          .setSession(res.data.accessToken, res.data.refreshToken, res.data.user);
        return res.data.accessToken;
      })
      .catch(async (err: unknown) => {
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        // Only clear local session if the server explicitly rejected the refresh token (401/403).
        // Never log the user out on network errors, timeouts, or backend cold-starts/restarts (5xx).
        if (status === 401 || status === 403) {
          await useAuthStore.getState().clearSession();
        }
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    if (!originalRequest || error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    const url = originalRequest.url ?? '';
    if (url.includes('/auth/')) {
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
    } catch {
      return Promise.reject(error);
    }
  },
);

const TECHNICAL_MESSAGE_PATTERN =
  /https?:\/\/|Network Error|timeout of|ECONNABORTED|ECONNREFUSED|ENOTFOUND|ERR_NETWORK|Request failed with status code|Internal server error|Cannot (GET|POST|PUT|PATCH|DELETE)\s/i;

export function getApiErrorMessage(error: unknown, fallback?: string): string {
  const defaultFallback = fallback || i18n.t('common.errorGeneric');

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      const isTimeout =
        error.code === 'ECONNABORTED' ||
        error.code === 'ETIMEDOUT' ||
        /timeout/i.test(error.message ?? '');
      return isTimeout ? i18n.t('common.timeoutError') : i18n.t('common.networkError');
    }

    const status = error.response.status;
    if (status >= 500) {
      return i18n.t('common.serverError');
    }
    if (status === 429) {
      return i18n.t('common.rateLimitError');
    }

    const data = error.response.data as { message?: string | string[] } | undefined;
    const raw = Array.isArray(data?.message)
      ? data.message.map((item) => String(item).trim()).filter(Boolean).join(', ')
      : typeof data?.message === 'string'
        ? data.message.trim()
        : '';

    if (raw && !TECHNICAL_MESSAGE_PATTERN.test(raw)) {
      return raw;
    }

    if (status === 401) {
      return i18n.t('common.sessionExpired');
    }
  }

  return defaultFallback;
}
