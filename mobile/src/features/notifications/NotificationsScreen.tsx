import { Ionicons } from '@expo/vector-icons';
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
import {
  radius,
  shadows,
  spacing,
  ThemeColors,
  touchTarget,
  useTheme,
  useThemedStyles,
} from '../../theme';
import { NotificationItem } from '../../types/api';
import { formatDateTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

function iconForType(
  type: string,
  colors: ThemeColors,
): {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
} {
  if (type === 'new_message') {
    return { name: 'chatbubble-ellipses', color: colors.primaryDark, bg: colors.primaryLight };
  }
  if (type === 'fare_updated') {
    return { name: 'cash-outline', color: colors.success, bg: colors.successLight };
  }
  if (type === 'trip_booked') {
    return { name: 'car-sport', color: colors.primaryDark, bg: colors.primaryLight };
  }
  if (type === 'trip_cancelled') {
    return { name: 'close-circle', color: colors.danger, bg: colors.dangerLight };
  }
  if (type === 'rate_prompt') {
    return { name: 'star', color: colors.accentDark, bg: colors.accentLight };
  }
  if (type === 'route_alert') {
    return { name: 'location', color: colors.primaryDark, bg: colors.primaryLight };
  }
  if (type === 'join_request' || type === 'request_accepted' || type === 'member_joined') {
    return { name: 'person-add', color: colors.primaryDark, bg: colors.primaryLight };
  }
  if (type === 'member_left' || type === 'member_removed' || type === 'request_rejected') {
    return { name: 'person-remove-outline', color: colors.textSecondary, bg: colors.surfaceMuted };
  }
  return { name: 'notifications', color: colors.primaryDark, bg: colors.primaryLight };
}

export function NotificationsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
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
          const icon = iconForType(item.type, colors);
          return (
            <TouchableOpacity
              onPress={() => void handlePress(item)}
              style={[styles.card, unread && styles.unreadCard]}
            >
              <View style={[styles.iconCircle, { backgroundColor: icon.bg }]}>
                <Ionicons name={icon.name} size={18} color={icon.color} />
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
              <View style={[styles.emptyIconCircle, styles.emptyErrorCircle]}>
                <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
              </View>
              <Text style={styles.emptyText}>
                {getApiErrorMessage(query.error, t('common.errorGeneric'))}
              </Text>
              <Button
                title={t('common.retry')}
                variant="outline"
                icon="refresh"
                onPress={() => void query.refetch()}
                style={styles.retryBtn}
              />
            </View>
          ) : !query.isLoading ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="notifications-off-outline" size={28} color={colors.primary} />
              </View>
              <Text style={styles.emptyText}>{t('notifications.empty')}</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.background,
    },
    list: {
      padding: spacing.lg,
      gap: spacing.sm + 2,
      flexGrow: 1,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      minHeight: touchTarget.minHeight,
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      padding: spacing.md + 2,
      borderWidth: 1,
      borderColor: theme.border,
      gap: spacing.md,
      ...shadows.sm,
    },
    unreadCard: {
      borderColor: theme.primary,
      backgroundColor: theme.primarySoft,
    },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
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
      color: theme.text,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.primary,
    },
    body: {
      fontSize: 13,
      color: theme.textSecondary,
      marginVertical: 4,
      lineHeight: 18,
    },
    time: {
      fontSize: 11,
      color: theme.textMuted,
    },
    emptyBox: {
      backgroundColor: theme.surface,
      borderRadius: radius.xl,
      padding: spacing.xl,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      marginTop: spacing.md,
      ...shadows.sm,
    },
    emptyIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyErrorCircle: {
      backgroundColor: theme.dangerLight,
    },
    emptyText: {
      color: theme.textSecondary,
      fontSize: 14,
      textAlign: 'center',
    },
    retryBtn: {
      marginTop: spacing.md,
    },
  });
