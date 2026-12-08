import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useNotificationsQuery } from '../../api/hooks';
import { Button } from '../../components/Button';
import { RootStackParamList } from '../../navigation/types';
import { colors, radius, spacing, touchTarget } from '../../theme';
import { NotificationItem } from '../../types/api';
import { formatDateTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

function iconForType(type: string): string {
  if (type === 'new_message') return '💬';
  if (type === 'fare_updated') return '💵';
  if (type === 'trip_booked') return '🚕';
  if (type === 'trip_cancelled') return '✕';
  if (type === 'rate_prompt') return '★';
  if (type === 'route_alert') return '📍';
  if (type === 'join_request' || type === 'request_accepted' || type === 'member_joined') {
    return '🙋';
  }
  if (type === 'member_left' || type === 'member_removed' || type === 'request_rejected') {
    return '👋';
  }
  return '🔔';
}

export function NotificationsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const query = useNotificationsQuery();

  const handlePress = async (item: NotificationItem) => {
    if (!item.readAt) {
      try {
        await apiClient.post(`/notifications/${item.id}/read`);
        void qc.invalidateQueries({ queryKey: ['notifications'] });
      } catch {
        // Ignore read error
      }
    }
    const tripId = item.payload?.tripId;
    if (tripId && item.type !== 'member_removed' && item.type !== 'request_rejected') {
      if (item.type === 'new_message') {
        navigation.navigate('TripChat', { tripId });
      } else if (item.type === 'rate_prompt') {
        navigation.navigate('RateTrip', { tripId });
      } else {
        navigation.navigate('TripDetails', { tripId });
      }
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <FlatList
        data={query.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshing={query.isRefetching}
        onRefresh={() => void query.refetch()}
        renderItem={({ item }) => {
          const unread = !item.readAt;
          return (
            <TouchableOpacity
              onPress={() => void handlePress(item)}
              style={[styles.card, unread && styles.unreadCard]}
            >
              <View style={styles.iconCircle}>
                <Text style={styles.iconText}>{iconForType(item.type)}</Text>
              </View>
              <View style={styles.textCol}>
                <View style={styles.titleRow}>
                  <Text style={styles.title} numberOfLines={1}>
                    {item.payload?.title ?? item.type}
                  </Text>
                  {unread ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.body}>{item.payload?.body ?? ''}</Text>
                <Text style={styles.time}>{formatDateTime(item.createdAt, i18n.language)}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          query.isError ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>⚠️</Text>
              <Text style={styles.emptyText}>
                {getApiErrorMessage(query.error, t('common.errorGeneric'))}
              </Text>
              <Button
                title={t('common.retry')}
                variant="outline"
                onPress={() => void query.refetch()}
                style={styles.retryBtn}
              />
            </View>
          ) : !query.isLoading ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={styles.emptyText}>{t('notifications.empty')}</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  unreadCard: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 16,
  },
  textCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  body: {
    fontSize: 13,
    color: colors.textSecondary,
    marginVertical: 4,
  },
  time: {
    fontSize: 11,
    color: colors.textMuted,
  },
  emptyBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: spacing.sm,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.md,
  },
});
