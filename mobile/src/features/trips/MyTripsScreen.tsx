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
import { TripCard } from '../../components/TripCard';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { colors, radius, spacing, touchTarget } from '../../theme';
import { formatDateTime } from '../../utils/format';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'MyTrips'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function MyTripsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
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
              {
                key: 'requests',
                label:
                  requestBadgeCount > 0
                    ? `${t('myTrips.requests')} (${requestBadgeCount})`
                    : t('myTrips.requests'),
              },
            ] as const
          ).map((item) => (
            <TouchableOpacity
              key={item.key}
              onPress={() => setTab(item.key)}
              style={[styles.tabBtn, tab === item.key && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, tab === item.key && styles.tabTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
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
                    <Avatar name={req.requester.fullName} uri={req.requester.avatarUrl} size={44} />
                    <View style={styles.requesterInfo}>
                      <Text style={styles.requesterName}>
                        {req.requester.fullName ?? 'RideMate'}
                      </Text>
                      <Text style={styles.requestMeta}>
                        ★{' '}
                        {req.requester.ratingCount > 0
                          ? req.requester.ratingAvg.toFixed(1)
                          : t('common.ratingNew')}{' '}
                        · {t('common.tripsCompleted', { count: req.requester.tripsCompleted })} ·{' '}
                        {t('common.noShows', { count: req.requester.noShowCount })}
                      </Text>
                      <Text style={styles.routeMini} numberOfLines={1}>
                        {req.pickupLabel} → {req.destLabel} (
                        {formatDateTime(req.departAt, i18n.language)})
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <View style={styles.decisionRow}>
                    <Button
                      title={t('myTrips.reject')}
                      variant="outline"
                      onPress={() =>
                        void handleDecision(req.tripId, req.requester.id, 'reject')
                      }
                      style={styles.decisionBtn}
                    />
                    <Button
                      title={t('myTrips.accept')}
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

          {requestsQuery.isError &&
          (requestsQuery.data?.incoming.length ?? 0) === 0 &&
          (requestsQuery.data?.outgoing.length ?? 0) === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>⚠️</Text>
              <Text style={styles.emptyText}>
                {getApiErrorMessage(requestsQuery.error, t('common.errorGeneric'))}
              </Text>
              <Button
                title={t('common.retry')}
                variant="outline"
                onPress={() => void requestsQuery.refetch()}
                style={styles.retryBtn}
              />
            </View>
          ) : (requestsQuery.data?.incoming.length ?? 0) === 0 &&
          (requestsQuery.data?.outgoing.length ?? 0) === 0 &&
          !requestsQuery.isLoading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>⇄</Text>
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
            activeQuery.isError ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>⚠️</Text>
                <Text style={styles.emptyText}>
                  {getApiErrorMessage(activeQuery.error, t('common.errorGeneric'))}
                </Text>
                <Button
                  title={t('common.retry')}
                  variant="outline"
                  onPress={() => void activeQuery.refetch()}
                  style={styles.retryBtn}
                />
              </View>
            ) : !activeQuery.isLoading ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>{tab === 'upcoming' ? '🚕' : '✓'}</Text>
                <Text style={styles.emptyText}>
                  {tab === 'upcoming' ? t('myTrips.emptyUpcoming') : t('myTrips.emptyPast')}
                </Text>
                {tab === 'upcoming' ? (
                  <View style={styles.emptyActions}>
                    <Button
                      title={t('home.searchButton')}
                      onPress={() => navigation.navigate('Find')}
                      style={styles.decisionBtn}
                    />
                    <Button
                      title={t('home.postTripButton')}
                      variant="outline"
                      onPress={() => navigation.navigate('PostTrip')}
                      style={styles.decisionBtn}
                    />
                  </View>
                ) : null}
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: touchTarget.minHeight - 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  tabBtnActive: {
    backgroundColor: colors.surface,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  listContent: {
    padding: spacing.lg,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  requestCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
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
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  requestMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginVertical: 2,
  },
  routeMini: {
    fontSize: 13,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  decisionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  decisionBtn: {
    flex: 1,
  },
  emptyCard: {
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
    color: colors.primaryDark,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: 14,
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
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
});
