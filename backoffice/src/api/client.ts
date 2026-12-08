import axios, { AxiosError } from 'axios';
import { clearAuthState, loadAuthState } from '../store/authStore';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').replace(
  /\/+$/,
  '',
);

export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const { accessToken } = loadAuthState();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      clearAuthState();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

const TECHNICAL_MESSAGE_PATTERN =
  /https?:\/\/|Network Error|timeout of|ECONNABORTED|ECONNREFUSED|ENOTFOUND|ERR_NETWORK|Request failed with status code|Internal server error|Cannot (GET|POST|PUT|PATCH|DELETE)\s/i;

export function getApiErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      const isTimeout =
        err.code === 'ECONNABORTED' ||
        err.code === 'ETIMEDOUT' ||
        /timeout/i.test(err.message ?? '');
      return isTimeout
        ? 'The request took too long. Please try again.'
        : 'Unable to reach the server. Please check your connection and try again.';
    }

    const status = err.response.status;
    if (status >= 500) {
      return 'The service is temporarily unavailable. Please try again shortly.';
    }
    if (status === 429) {
      return 'Too many requests. Please wait a moment and try again.';
    }

    const data = err.response.data as { message?: string | string[]; error?: string } | undefined;
    const rawMessage = Array.isArray(data?.message)
      ? data.message.map((item) => String(item).trim()).filter(Boolean).join(', ')
      : typeof data?.message === 'string'
        ? data.message.trim()
        : '';

    if (rawMessage && !TECHNICAL_MESSAGE_PATTERN.test(rawMessage)) {
      return rawMessage;
    }

    if (typeof data?.error === 'string' && data.error.trim() && !TECHNICAL_MESSAGE_PATTERN.test(data.error)) {
      return data.error.trim();
    }

    if (status === 401) {
      return 'Your session has expired. Please sign in again.';
    }
    if (status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (status === 404) {
      return 'The requested record could not be found.';
    }
  }

  return fallback;
}
