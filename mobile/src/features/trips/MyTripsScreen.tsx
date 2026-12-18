import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useMyTripsQuery, useRequestsInboxQuery } from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { OfflineBanner } from '../../components/OfflineBanner';
import { SkeletonCardList } from '../../components/SkeletonCard';
import { TripCard } from '../../components/TripCard';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import {
  radius,
  shadows,
  spacing,
  ThemeColors,
  touchTarget,
  useTheme,
  useThemedStyles,
} from '../../theme';
import { formatDateTime } from '../../utils/format';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'MyTrips'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function MyTripsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const qc = useQueryClient();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'requests'>('upcoming');
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const upcomingQuery = useMyTripsQuery('upcoming');
  const pastQuery = useMyTripsQuery('past');
  const requestsQuery = useRequestsInboxQuery();

  const requestBadgeCount =
    (requestsQuery.data?.incoming.length ?? 0) +
    (requestsQuery.data?.outgoing.length ?? 0);

  const handleDecision = async (tripId: string, userId: string, action: 'accept' | 'reject') => {
    setDecisionError(null);
    try {
      await apiClient.post(`/trips/${tripId}/members/${userId}/${action}`);
      void qc.invalidateQueries({ queryKey: ['trips'] });
      void qc.invalidateQueries({ queryKey: ['trip', tripId] });
    } catch (err) {
      setDecisionError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  const activeQuery = tab === 'upcoming' ? upcomingQuery : pastQuery;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <View style={styles.header}>
        <Text style={styles.title}>{t('myTrips.title')}</Text>
        <View style={styles.tabRow}>
          {(
            [
              { key: 'upcoming', label: t('myTrips.upcoming') },
              { key: 'past', label: t('myTrips.past') },
              { key: 'requests', label: t('myTrips.requests'), badge: requestBadgeCount },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => setTab(item.key)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {item.label}
                </Text>
                {'badge' in item && item.badge > 0 ? (
                  <View style={[styles.badgePill, active && styles.badgePillActive]}>
                    <Text style={[styles.badgeText, active && styles.badgeTextActive]}>
                      {item.badge}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {tab === 'requests' ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={requestsQuery.isRefetching}
              onRefresh={() => void requestsQuery.refetch()}
            />
          }
        >
          {decisionError ? <Text style={styles.errorText}>{decisionError}</Text> : null}
          {(requestsQuery.data?.incoming.length ?? 0) > 0 ? (
            <>
              <Text style={styles.sectionTitle}>{t('myTrips.incomingRequests')}</Text>
              {(requestsQuery.data?.incoming ?? []).map((req) => (
                <View key={req.requestId} style={styles.requestCard}>
                  <TouchableOpacity
                    style={styles.requesterRow}
                    onPress={() =>
                      navigation.navigate('PublicProfile', { userId: req.requester.id })
                    }
                  >
                    <Avatar name={req.requester.fullName} uri={req.requester.avatarUrl} size={46} />
                    <View style={styles.requesterInfo}>
                      <Text style={styles.requesterName}>
                        {req.requester.fullName ?? 'RideMate'}
                      </Text>
                      <View style={styles.ratingRow}>
                        <Ionicons name="star" size={12} color={colors.accent} />
                        <Text style={styles.requestMeta}>
                          {req.requester.ratingCount > 0
                            ? req.requester.ratingAvg.toFixed(1)
                            : t('common.ratingNew')}{' '}
                          · {t('common.tripsCompleted', { count: req.requester.tripsCompleted })} ·{' '}
                          {t('common.noShows', { count: req.requester.noShowCount })}
                        </Text>
                      </View>
                      <View style={styles.routeBadge}>
                        <Ionicons name="navigate-outline" size={12} color={colors.primaryDark} />
                        <Text style={styles.routeMini} numberOfLines={1}>
                          {req.pickupLabel} → {req.destLabel} (
                          {formatDateTime(req.departAt, i18n.language)})
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>

                  <View style={styles.decisionRow}>
                    <Button
                      title={t('myTrips.reject')}
                      variant="outline"
                      icon="close-outline"
                      onPress={() =>
                        void handleDecision(req.tripId, req.requester.id, 'reject')
                      }
                      style={styles.decisionBtn}
                    />
                    <Button
                      title={t('myTrips.accept')}
                      icon="checkmark"
                      onPress={() =>
                        void handleDecision(req.tripId, req.requester.id, 'accept')
                      }
                      style={styles.decisionBtn}
                    />
                  </View>
                </View>
              ))}
            </>
          ) : null}

          {(requestsQuery.data?.outgoing.length ?? 0) > 0 ? (
            <>
              <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>
                {t('myTrips.outgoingRequests')}
              </Text>
              {(requestsQuery.data?.outgoing ?? []).map((item) => (
                <TripCard
                  key={item.requestId}
                  trip={item.trip}
                  onPress={() => navigation.navigate('TripDetails', { tripId: item.trip.id })}
                />
              ))}
            </>
          ) : null}

          {requestsQuery.isLoading ? (
            <SkeletonCardList count={2} />
          ) : requestsQuery.isError &&
          (requestsQuery.data?.incoming.length ?? 0) === 0 &&
          (requestsQuery.data?.outgoing.length ?? 0) === 0 ? (
            <View style={styles.emptyCard}>
              <View style={[styles.emptyIconCircle, styles.emptyErrorCircle]}>
                <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
              </View>
              <Text style={styles.emptyText}>
                {getApiErrorMessage(requestsQuery.error, t('common.errorGeneric'))}
              </Text>
              <Button
                title={t('common.retry')}
                variant="outline"
                icon="refresh"
                onPress={() => void requestsQuery.refetch()}
                style={styles.retryBtn}
              />
            </View>
          ) : (requestsQuery.data?.incoming.length ?? 0) === 0 &&
          (requestsQuery.data?.outgoing.length ?? 0) === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="swap-horizontal-outline" size={28} color={colors.primary} />
              </View>
              <Text style={styles.emptyText}>{t('myTrips.emptyRequests')}</Text>
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <FlatList
          data={activeQuery.data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshing={activeQuery.isRefetching}
          onRefresh={() => void activeQuery.refetch()}
          renderItem={({ item }) => (
            <TripCard
              trip={item}
              onPress={() => navigation.navigate('TripDetails', { tripId: item.id })}
            />
          )}
          ListEmptyComponent={
            activeQuery.isLoading ? (
              <SkeletonCardList count={3} />
            ) : activeQuery.isError ? (
              <View style={styles.emptyCard}>
                <View style={[styles.emptyIconCircle, styles.emptyErrorCircle]}>
                  <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
                </View>
                <Text style={styles.emptyText}>
                  {getApiErrorMessage(activeQuery.error, t('common.errorGeneric'))}
                </Text>
                <Button
                  title={t('common.retry')}
                  variant="outline"
                  icon="refresh"
                  onPress={() => void activeQuery.refetch()}
                  style={styles.retryBtn}
                />
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons
                    name={tab === 'upcoming' ? 'car-sport-outline' : 'checkmark-done-outline'}
                    size={28}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.emptyText}>
                  {tab === 'upcoming' ? t('myTrips.emptyUpcoming') : t('myTrips.emptyPast')}
                </Text>
                {tab === 'upcoming' ? (
                  <View style={styles.emptyActions}>
                    <Button
                      title={t('home.searchButton')}
                      icon="search"
                      onPress={() => navigation.navigate('Find')}
                      style={styles.decisionBtn}
                    />
                    <Button
                      title={t('home.postTripButton')}
                      icon="add-circle-outline"
                      variant="outline"
                      onPress={() => navigation.navigate('PostTrip')}
                      style={styles.decisionBtn}
                    />
                  </View>
                ) : null}
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.surface,
    },
    header: {
      backgroundColor: theme.surface,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    title: {
      fontSize: 23,
      fontWeight: '800',
      color: theme.text,
      letterSpacing: -0.3,
      marginBottom: spacing.md,
    },
    tabRow: {
      flexDirection: 'row',
      backgroundColor: theme.surfaceMuted,
      borderRadius: radius.full,
      padding: 4,
    },
    tabBtn: {
      flex: 1,
      flexDirection: 'row',
      gap: 5,
      minHeight: touchTarget.minHeight - 4,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.full,
      paddingHorizontal: spacing.xs,
    },
    tabBtnActive: {
      backgroundColor: theme.surface,
      ...shadows.sm,
    },
    tabText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    tabTextActive: {
      color: theme.primaryDark,
      fontWeight: '800',
    },
    badgePill: {
      backgroundColor: theme.accent,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: radius.full,
    },
    badgePillActive: {
      backgroundColor: theme.primary,
    },
    badgeText: {
      fontSize: 10,
      fontWeight: '800',
      color: theme.white,
    },
    badgeTextActive: {
      color: theme.white,
    },
    listContent: {
      padding: spacing.lg,
      backgroundColor: theme.background,
      flexGrow: 1,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginBottom: spacing.sm,
    },
    requestCard: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: spacing.md,
      ...shadows.sm,
    },
    requesterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginBottom: spacing.md,
    },
    requesterInfo: {
      flex: 1,
    },
    requesterName: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text,
    },
    ratingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginVertical: 3,
    },
    requestMeta: {
      fontSize: 12,
      color: theme.textSecondary,
      flex: 1,
    },
    routeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.primarySoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radius.sm,
      marginTop: 2,
    },
    routeMini: {
      flex: 1,
      fontSize: 12,
      color: theme.primaryDark,
      fontWeight: '700',
    },
    decisionRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    decisionBtn: {
      flex: 1,
    },
    emptyCard: {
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
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyErrorCircle: {
      backgroundColor: theme.dangerLight,
    },
    emptyText: {
      textAlign: 'center',
      color: theme.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    emptyActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.lg,
      width: '100%',
    },
    retryBtn: {
      marginTop: spacing.md,
    },
    errorText: {
      color: theme.danger,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
  });
