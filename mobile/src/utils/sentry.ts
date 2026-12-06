import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';

let initialized = false;

export function initSentry(): void {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn || initialized || Platform.OS === 'web') {
    return;
  }
  Sentry.init({
    dsn,
    tracesSampleRate: 0.2,
  });
  initialized = true;
}

export function captureError(error: unknown): void {
  if (!initialized) {
    return;
  }
  Sentry.captureException(error);
}
