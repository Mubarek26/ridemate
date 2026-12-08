import NetInfo from '@react-native-community/netinfo';
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { io } from 'socket.io-client';
import { apiClient, refreshAccessToken, SOCKET_BASE_URL } from './src/api/client';
import { NotificationToast } from './src/components/NotificationToast';
import './src/i18n';
import { RootNavigator } from './src/navigation/RootNavigator';
import { RootStackParamList } from './src/navigation/types';
import { useAuthStore } from './src/store/authStore';
import { colors } from './src/theme';
import { NotificationItem } from './src/types/api';
import { registerForPushNotificationsAsync } from './src/utils/notifications';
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
  const hydrate = useAuthStore((s) => s.hydrate);
  const setOffline = useAuthStore((s) => s.setOffline);

  const [toastNotification, setToastNotification] = useState<NotificationItem | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void hydrate();
    const unsubscribe = NetInfo.addEventListener((state) => {
      setOffline(state.isConnected === false);
    });
    return () => unsubscribe();
  }, [hydrate, setOffline]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }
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
  }, [accessToken]);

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
      void refreshAccessToken().then((fresh) => {
        if (fresh) {
          socket.auth = { token: fresh };
        }
      });
    });

    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      socket.disconnect();
    };
  }, [accessToken]);

  useEffect(() => {
    const navigateFromPushData = (data: Record<string, unknown> | undefined) => {
      const tripId = typeof data?.tripId === 'string' ? data.tripId : undefined;
      const type = typeof data?.type === 'string' ? data.type : undefined;
      if (!tripId || !navigationRef.isReady()) {
        return;
      }
      if (type === 'member_removed' || type === 'request_rejected') {
        return;
      }
      if (type === 'new_message') {
        navigationRef.navigate('TripChat', { tripId });
      } else if (type === 'rate_prompt') {
        navigationRef.navigate('RateTrip', { tripId });
      } else {
        navigationRef.navigate('TripDetails', { tripId });
      }
    };

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      navigateFromPushData(response.notification.request.content.data);
    });

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        navigateFromPushData(response.notification.request.content.data);
      }
    });

    return () => subscription.remove();
  }, []);

  const handleToastPress = (item: NotificationItem) => {
    setToastNotification(null);
    if (!item.readAt) {
      void apiClient
        .post(`/notifications/${item.id}/read`)
        .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
        .catch(() => undefined);
    }

    const tripId = item.payload?.tripId;
    if (
      tripId &&
      item.type !== 'member_removed' &&
      item.type !== 'request_rejected' &&
      navigationRef.isReady()
    ) {
      if (item.type === 'new_message') {
        navigationRef.navigate('TripChat', { tripId });
      } else if (item.type === 'rate_prompt') {
        navigationRef.navigate('RateTrip', { tripId });
      } else {
        navigationRef.navigate('TripDetails', { tripId });
      }
    }
  };

  if (!hydrated) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer ref={navigationRef}>
          <StatusBar style="dark" />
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
    backgroundColor: colors.background,
  },
});
