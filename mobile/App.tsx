import NetInfo from '@react-native-community/netinfo';
import {
  createNavigationContainerRef,
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { io } from 'socket.io-client';
import { apiClient, refreshAccessToken, SOCKET_BASE_URL } from './src/api/client';
import { NotificationToast } from './src/components/NotificationToast';
import './src/i18n';
import { RootNavigator } from './src/navigation/RootNavigator';
import { RootStackParamList } from './src/navigation/types';
import { useAuthStore } from './src/store/authStore';
import {
  shouldShowNotificationCategory,
  usePreferencesStore,
} from './src/store/preferencesStore';
import { useThemeStore } from './src/store/themeStore';
import { useTheme } from './src/theme';
import { NotificationItem } from './src/types/api';
import { registerForPushNotificationsAsync } from './src/utils/notifications';
import {
  flushAllQueuedMessages,
  refreshPendingOutboxCount,
} from './src/utils/offlineCache';
import { initSentry } from './src/utils/sentry';

initSentry();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export default function App() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);
  const setOffline = useAuthStore((s) => s.setOffline);

  const themeHydrated = useThemeStore((s) => s.hydrated);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const hydratePreferences = usePreferencesStore((s) => s.hydrate);
  const { colors, isDark } = useTheme();

  const [toastNotification, setToastNotification] = useState<NotificationItem | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingNotificationsNavRef = useRef(false);
  const handledResponseIdsRef = useRef<Set<string>>(new Set());
  const wasOfflineRef = useRef(false);

  const canOpenNotificationsScreen = Boolean(hydrated && accessToken && user?.fullName);

  const openNotificationsScreen = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    if (canOpenNotificationsScreen && navigationRef.isReady()) {
      pendingNotificationsNavRef.current = false;
      navigationRef.navigate('Notifications');
      return;
    }
    pendingNotificationsNavRef.current = true;
  }, [canOpenNotificationsScreen]);

  const syncOutboxAndRefresh = useCallback(async () => {
    if (!useAuthStore.getState().accessToken) {
      return;
    }
    const flushedTrips = await flushAllQueuedMessages();
    for (const tid of flushedTrips) {
      void queryClient.invalidateQueries({ queryKey: ['trip', tid, 'messages'] });
    }
  }, []);

  useEffect(() => {
    void hydrate();
    void hydrateTheme();
    void hydratePreferences();
    void refreshPendingOutboxCount();

    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = state.isConnected === false;
      setOffline(offline);
      if (!offline && wasOfflineRef.current) {
        void syncOutboxAndRefresh();
      }
      wasOfflineRef.current = offline;
    });
    return () => unsubscribe();
  }, [hydrate, hydrateTheme, hydratePreferences, setOffline, syncOutboxAndRefresh]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    void syncOutboxAndRefresh();
    void (async () => {
      const pushToken = await registerForPushNotificationsAsync();
      if (pushToken) {
        try {
          await apiClient.put('/users/me/push-token', { pushToken });
        } catch {
          // Non-fatal if push token upload fails
        }
      }
    })();
  }, [accessToken, syncOutboxAndRefresh]);

  // Global real-time WebSocket subscription for notifications & live badge/trip updates
  useEffect(() => {
    if (!accessToken) {
      return;
    }

    const socket = io(`${SOCKET_BASE_URL}/notifications`, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('notification', (item: NotificationItem) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      if (item.payload?.tripId) {
        void queryClient.invalidateQueries({ queryKey: ['trip', item.payload.tripId] });
      }

      const prefs = usePreferencesStore.getState();
      if (!shouldShowNotificationCategory(item.type, prefs)) {
        return;
      }

      setToastNotification(item);
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = setTimeout(() => {
        setToastNotification(null);
      }, 4500);
    });

    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') {
        void refreshAccessToken().then((fresh) => {
          if (fresh) {
            socket.auth = { token: fresh };
            socket.connect();
          }
        });
      }
    });

    socket.on('connect_error', () => {
      // Let Socket.IO retry on transient network/startup errors without forcing token refresh
    });

    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      socket.disconnect();
    };
  }, [accessToken]);

  useEffect(() => {
    if (pendingNotificationsNavRef.current && canOpenNotificationsScreen && navigationRef.isReady()) {
      pendingNotificationsNavRef.current = false;
      navigationRef.navigate('Notifications');
    }
  }, [canOpenNotificationsScreen]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const handleNotificationResponse = (response: Notifications.NotificationResponse) => {
      const responseId = response.notification.request.identifier;
      if (handledResponseIdsRef.current.has(responseId)) {
        return;
      }
      handledResponseIdsRef.current.add(responseId);
      openNotificationsScreen();
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse,
    );

    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          handleNotificationResponse(response);
        }
      })
      .catch(() => undefined);

    return () => subscription.remove();
  }, [openNotificationsScreen]);

  const handleToastPress = (item: NotificationItem) => {
    setToastNotification(null);
    if (!item.readAt) {
      void apiClient
        .post(`/notifications/${item.id}/read`)
        .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
        .catch(() => undefined);
    }

    openNotificationsScreen();
  };

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.accent,
      },
    };
  }, [colors, isDark]);

  if (!hydrated || !themeHydrated) {
    return (
      <View style={[styles.loader, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer
          ref={navigationRef}
          theme={navTheme}
          onReady={() => {
            if (pendingNotificationsNavRef.current && canOpenNotificationsScreen) {
              pendingNotificationsNavRef.current = false;
              navigationRef.navigate('Notifications');
            }
          }}
        >
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <RootNavigator />
          <NotificationToast
            notification={toastNotification}
            onPress={handleToastPress}
            onDismiss={() => setToastNotification(null)}
          />
        </NavigationContainer>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
