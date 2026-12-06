import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { AuthTokensResponse } from '../types/api';

function resolveLocalUrl(rawUrl: string): string {
  if (Platform.OS === 'web') {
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
      .catch(async () => {
        await useAuthStore.getState().clearSession();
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

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) {
      return data.message.join(', ');
    }
    if (typeof data?.message === 'string') {
      return data.message;
    }
    if (!error.response) {
      return `Cannot reach server at ${API_BASE_URL} (${error.message})`;
    }
  }
  return fallback;
}
